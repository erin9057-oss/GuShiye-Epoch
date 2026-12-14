using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Runtime.InteropServices;
using System.Threading.Tasks;

public sealed class Options {
    public string player="", planet="", theme="Infinite";
    public string[] paths={"","",""};
    public bool login, unlock, mute;
    public string[] labels {get{return paths.Select(p=>Path.GetFileNameWithoutExtension(p)).ToArray();}}
}

// Ask Explorer to treat the borderless window as full screen on its own monitor.
[ComImport, Guid("602D4995-B13A-429B-A66E-1935E44F4317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ITaskbarList2 {
    void HrInit();
    void AddTab(IntPtr hwnd);
    void DeleteTab(IntPtr hwnd);
    void ActivateTab(IntPtr hwnd);
    void SetActiveAlt(IntPtr hwnd);
    void MarkFullscreenWindow(IntPtr hwnd,[MarshalAs(UnmanagedType.Bool)] bool full);
}

sealed class Stage : Form {
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint process);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int cx,int cy,uint flags);
    ITaskbarList2 shell;
    readonly Rectangle display;
    public Stage(Screen screen){
        display=screen.Bounds;
        Text="时序";
        FormBorderStyle=FormBorderStyle.None;
        StartPosition=FormStartPosition.Manual;
        ShowInTaskbar=false;
        BackColor=Color.Black;
        Bounds=display;
        TopMost=true;
    }
    public static bool ShellInFront(){
        uint id;GetWindowThreadProcessId(GetForegroundWindow(),out id);
        if(id==0)return true;
        try{
            using(var p=Process.GetProcessById((int)id)){
                return new[]{"StartMenuExperienceHost","ShellExperienceHost","SearchHost","SearchApp","explorer","LogonUI"}.Contains(p.ProcessName,StringComparer.OrdinalIgnoreCase);
            }
        }catch(ArgumentException){return false;}
    }
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point point);
    static bool LauncherAt(IntPtr hwnd){
        uint id;GetWindowThreadProcessId(hwnd,out id);
        if(id==0)return false;
        try{
            using(var p=Process.GetProcessById((int)id)){
                return p.ProcessName=="StartMenuExperienceHost"||p.ProcessName=="SearchApp"||p.ProcessName=="SearchHost";
            }
        }catch(ArgumentException){return false;}
    }
    [DllImport("user32.dll")] static extern IntPtr FindWindow(string cls,string title);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd,uint message,IntPtr wParam,IntPtr lParam);
    bool dismissed;
    public void DismissStart(){
        if(dismissed)return;
        var foreground=GetForegroundWindow();
        if(!LauncherAt(foreground))return;
        var r=display;
        foreach(double x in new[]{.08,.5,.92}){
            var h=WindowFromPoint(new Point(r.Left+(int)(r.Width*x),r.Bottom-r.Height/5));
            if(!LauncherAt(h))continue;
            // Toggle only a confirmed open Start menu, without injecting keyboard input.
            var tray=FindWindow("Shell_TrayWnd",null);
            uint id;GetWindowThreadProcessId(h,out id);
            try{
                using(var p=Process.GetProcessById((int)id)){
                    if(p.ProcessName=="StartMenuExperienceHost" && GetForegroundWindow()==foreground && tray!=IntPtr.Zero)
                        dismissed=PostMessage(tray,0x0112,new IntPtr(0xF130),IntPtr.Zero);
                }
            }catch(ArgumentException){ }
            break;
        }
    }
    void Present(){
        if(IsDisposed||!Visible)return;
        DismissStart();
        SetWindowPos(Handle,new IntPtr(-1),display.X,display.Y,display.Width,display.Height,0x0040);
        SetForegroundWindow(Handle);
        Activate();
        try{
            if(shell==null){
                shell=(ITaskbarList2)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("56FDF344-FD6D-11D0-958A-006097C9A090")));
                shell.HrInit();
            }
            shell.MarkFullscreenWindow(Handle,true);
        }catch(COMException){ }
        if(Controls.Count>0)Controls[0].Focus();
    }
    protected override void OnShown(EventArgs e){
        base.OnShown(e);
        Present();
    }
    public async void Ready(){
        // During sign-in the shell may restore Start after the first frame.
        Present();
        foreach(int delay in new[]{160,320,520}){
            await Task.Delay(delay);
            if(IsDisposed||!Visible)return;
            if(ShellInFront())Present();
        }
        Deactivate+=(s,e)=>{if(!IsDisposed)Close();};
    }
    protected override void OnFormClosed(FormClosedEventArgs e){
        if(shell!=null){
            try{shell.MarkFullscreenWindow(Handle,false);}catch(COMException){ }
            Marshal.ReleaseComObject(shell);shell=null;
        }
        base.OnFormClosed(e);
    }
}

class Epoch : ApplicationContext {
    static readonly string Root=AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Epoch","User");
    static readonly string Prefs=Path.Combine(Data,"settings.json");
    static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
    static readonly string[] Apps={"explorer","dwm","ShellExperienceHost","SearchHost","StartMenuExperienceHost","TextInputHost"};
    static readonly Icon Star=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    readonly Control ui=new Control();
    NotifyIcon tray;
    Form panel,film;
    Options saved=new Options();
    string[] draft;
    bool locked;
    CoreWebView2Environment env;
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
    [STAThread] static void Main(string[] args){
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        Application.EnableVisualStyles();
        Directory.CreateDirectory(Data);

        bool owner;
        using(var instance=new System.Threading.Mutex(true,"Local\\EpochDesktop",out owner)){
            using(var signal=new System.Threading.EventWaitHandle(false,System.Threading.EventResetMode.AutoReset,"Local\\EpochOpen")){
                if(!owner){signal.Set();return;}
                var app=new Epoch();
                var h=app.ui.Handle;
                System.Threading.ThreadPool.RegisterWaitForSingleObject(signal,(s,t)=>app.ui.BeginInvoke(new Action(app.Settings)),null,-1,false);
                app.ui.BeginInvoke(new Action(()=>app.Start(args)));
                Application.Run(app);
            }
        }
    }
    void Error(Exception e){
        MessageBox.Show(e.Message,"时序 · 顾时夜");
    }
    async void Start(string[] args){
        try {
            if(File.Exists(Prefs)) saved=Json.Deserialize<Options>(File.ReadAllText(Prefs));
            env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Data,"Web"),new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
            var menu=new ContextMenuStrip();
            menu.Items.Add("打开设置",null,(s,e)=>Settings());
            menu.Items.Add("播放",null,(s,e)=>ShowFilm(saved,false));
            menu.Items.Add("退出",null,(s,e)=>Quit());
            tray=new NotifyIcon{Icon=Star,Text="时序 · 顾时夜",ContextMenuStrip=menu,Visible=true};
            tray.DoubleClick+=(s,e)=>Settings();
            SystemEvents.SessionSwitch+=Session;
            if(args.Contains("--login")){if(saved.login)ShowFilm(saved,false);}
            else Settings();
        } catch(Exception e){Error(e);Quit();}
    }
    void Session(object sender,SessionSwitchEventArgs e){
        ui.BeginInvoke(new Action(()=>{
            if(e.Reason==SessionSwitchReason.SessionLock){
                locked=true;if(film!=null)film.Close();
            }else if(e.Reason==SessionSwitchReason.SessionUnlock){
                locked=false;if(saved.unlock)ShowFilm(saved,false);
            }
        }));
    }
    void Quit(){
        SystemEvents.SessionSwitch-=Session;
        if(tray!=null){tray.Visible=false;tray.Dispose();}
        ExitThread();
    }
    void Save(Options o){
        using(var k=Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run")){
            if(o.login||o.unlock)k.SetValue("EpochGuShiye","\""+Application.ExecutablePath+"\" --login");
            else k.DeleteValue("EpochGuShiye",false);
        }
        File.WriteAllText(Prefs,Json.Serialize(o));saved=o;
    }
    void Settings(){
        if(film!=null)return;
        if(panel!=null){panel.Show();panel.WindowState=FormWindowState.Normal;panel.Activate();return;}
        draft=(string[])saved.paths.Clone();
        float scale=ui.DeviceDpi/96f;
        var area=Screen.PrimaryScreen.WorkingArea;
        panel=new Form{Text="时序 · 顾时夜",Icon=Star,StartPosition=FormStartPosition.CenterScreen,BackColor=Color.FloralWhite,
            ClientSize=new Size(Math.Min(area.Width-22,(int)(852*scale)),Math.Min(area.Height-56,(int)(652*scale))),
            MinimumSize=new Size(540,420)};
        panel.FormClosed+=(s,e)=>panel=null;
        panel.Show();Page(panel,saved,true);
    }
    void ShowFilm(Options o,bool preview){
        if(locked||film!=null)return;
        var w=new Stage(preview&&panel!=null?Screen.FromControl(panel):Screen.PrimaryScreen);
        film=w;
        w.DismissStart();
        w.FormClosed+=(s,e)=>{
            film=null;
            if(preview && panel!=null&&!locked){panel.Show();panel.Activate();}
        };
        if(preview)panel.Hide();
        w.Show();Page(w,o,false);
    }
    async void Page(Form w,Options o,bool config){
        var v=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=w.BackColor};
        w.Controls.Add(v);
        try{
            await v.EnsureCoreWebView2Async(env);if(w.IsDisposed)return;
            var core=v.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.SetVirtualHostNameToFolderMapping("epoch.example",Path.Combine(Root,"UI"),CoreWebView2HostResourceAccessKind.Deny);
            var path=config?"index.html":o.theme+"/index.html";
            string addr="https://epoch.example/"+path;
            core.NavigationStarting+=(s,e)=>e.Cancel=e.Uri!=addr;
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            var parts=new Dictionary<string,string>();
            if(!config&&o.theme=="Infinite")foreach(string n in Apps){
                using(var ps=new ProcessList(n)) parts[n]=ps.items.Length>0?"ONLINE":"—";
            }
            var state=new {o.theme,o.labels,o.planet,o.player,o.login,o.unlock,o.mute,top=0,components=parts,nativeMusic=false};
            string bridge="window.epoch="+Json.Serialize(state)+";window.webkit={messageHandlers:{surface:{postMessage:m=>chrome.webview.postMessage(m)}}};";
            await core.AddScriptToExecuteOnDocumentCreatedAsync(bridge);
            if(w.IsDisposed)return;
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source!=addr||w.IsDisposed)return;
                var msg=e.WebMessageAsJson;
                w.BeginInvoke(new Action(()=>Message(w,v,o,config,msg)));
            };
            core.NavigationCompleted+=(s,e)=>{if(!w.IsDisposed&&!e.IsSuccess)w.Close();};
            core.Navigate(addr);v.Focus();
        } catch(Exception e){if(!w.IsDisposed){Error(e);w.Close();}}
    }
    class ProcessList : IDisposable {
        public Process[] items;
        public ProcessList(string name){items=Process.GetProcessesByName(name);}
        public void Dispose(){foreach(var p in items)p.Dispose();}
    }
    async void Message(Form w,WebView2 v,Options o,bool config,string raw){
        if(w.IsDisposed)return;
        try{
            if(!config){
                var s=Json.Deserialize<string>(raw);
                if(s=="ready"){
                    ((Stage)w).Ready();
                    if(o.theme=="Orbit")await v.ExecuteScriptAsync("if(!start)openScene()");
                }
                else if(s=="exit")w.Close();
                else if((s=="0"||s=="1"||s=="2")){
                    var path=o.paths[int.Parse(s)];
                    if(File.Exists(path)&&Path.GetExtension(path).ToLowerInvariant()==".exe"){
                        w.Close();Process.Start(new ProcessStartInfo(path){WorkingDirectory=Path.GetDirectoryName(path),UseShellExecute=true});
                    }
                }
                return;
            }
            var d=Json.Deserialize<Dictionary<string,object>>(raw);
            if(d.ContainsKey("preview")||d.ContainsKey("save")){
                bool view=d.ContainsKey("preview");
                var next=Json.ConvertToType<Options>(d[view?"preview":"save"]);
                if(next.theme!="Orbit"&&next.theme!="Infinite")return;
                next.paths=(string[])draft.Clone();
                if(view)ShowFilm(next,true);
                else {Save(next);await v.ExecuteScriptAsync("saved()");}
            }else{
                if(d.ContainsKey("reset"))draft=new string[]{"","",""};
                else if(d.ContainsKey("clear"))draft[(int)d["clear"]]="";
                else if(d.ContainsKey("pick")){
                    using(var choose=new OpenFileDialog{Filter="应用程序 (*.exe)|*.exe",Title="选择应用",RestoreDirectory=true}){
                        if(choose.ShowDialog(w)!=DialogResult.OK)return;
                        draft[(int)d["pick"]]=choose.FileName;
                    }
                }
                await v.ExecuteScriptAsync("setSlots("+Json.Serialize(new Options{paths=draft}.labels)+");changed()");
            }
        }catch(Exception e){if(!w.IsDisposed)Error(e);}
    }
}
