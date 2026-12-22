using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

public sealed class CyberStudyHubWindow : Form
{
    private readonly WebView2 browser = new WebView2();
    private readonly string profilePath;
    private readonly string contentPath;
    private HttpListener localServer;
    private bool darkTitleBar = true;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);

    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(IntPtr window, IntPtr insertAfter, int x, int y, int width, int height, uint flags);

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern int SetCurrentProcessExplicitAppUserModelID(string appId);

    protected override void OnHandleCreated(EventArgs args)
    {
        base.OnHandleCreated(args);
        ApplyTitleBarTheme();
    }

    private void ApplyTitleBarTheme()
    {
        if (!IsHandleCreated) return;
        // Native title bar: https://learn.microsoft.com/windows/apps/desktop/modernize/apply-windows-themes
        int dark = darkTitleBar ? 1 : 0;
        DwmSetWindowAttribute(Handle, 19, ref dark, sizeof(int));
        DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));
        // Explicit colors on Windows 11; older versions retain the immersive theme above.
        int caption = darkTitleBar ? 0x001C100A : -1;
        int text = darkTitleBar ? 0x00FFF6F1 : -1;
        DwmSetWindowAttribute(Handle, 35, ref caption, sizeof(int));
        DwmSetWindowAttribute(Handle, 36, ref text, sizeof(int));
        SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x0037);
        LogStartup("Barra de título: " + (darkTitleBar ? "escura" : "clara"));
    }

    private void SyncTitleBarTheme(object sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        string message;
        try { message = args.TryGetWebMessageAsString(); }
        catch (ArgumentException) { return; }
        if (message != "cyber-theme:dark" && message != "cyber-theme:light") return;
        SetDarkTitleBar(message == "cyber-theme:dark");
    }

    private void SetDarkTitleBar(bool isDark)
    {
        darkTitleBar = isDark;
        ApplyTitleBarTheme();
    }

    public CyberStudyHubWindow(string iconPath, string userDataPath, string contentFolder)
    {
        SetCurrentProcessExplicitAppUserModelID("Portfolio.CyberStudyHub");
        profilePath = userDataPath;
        contentPath = contentFolder;

        Text = "Cyber Study Hub";
        StartPosition = FormStartPosition.CenterScreen;
        var bounds = Screen.FromPoint(Cursor.Position).WorkingArea;
        ClientSize = new Size(Math.Min(1420, bounds.Width - 32), Math.Min(920, bounds.Height - 56));
        MinimumSize = new Size(720, 600);
        BackColor = Color.FromArgb(10, 16, 28);
        Icon = new Icon(iconPath);
        ShowIcon = true;
        ShowInTaskbar = true;

        browser.Dock = DockStyle.Fill;
        browser.CreationProperties = new CoreWebView2CreationProperties
        {
            UserDataFolder = profilePath
        };
        Controls.Add(browser);

        Shown += InitializeBrowser;
        FormClosed += (sender, args) =>
        {
            if (localServer != null) localServer.Close();
            browser.Dispose();
        };
    }

    private async void InitializeBrowser(object sender, EventArgs args)
    {
        try
        {
            LogStartup("WebView2 inicializando");
            await browser.EnsureCoreWebView2Async();
            LogStartup("WebView2 pronto");
            Uri localAddress = StartLocalServer();
            LogStartup("Servidor local iniciado: " + localAddress);
            browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.NewWindowRequested += OpenExternalWindow;
            browser.CoreWebView2.NavigationStarting += OpenExternalNavigation;
            browser.CoreWebView2.NavigationCompleted += async (navigationSender, navigationArgs) =>
            {
                if (navigationArgs.IsSuccess)
                {
                    string theme = await browser.CoreWebView2.ExecuteScriptAsync("document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'");
                    SetDarkTitleBar(theme.IndexOf("dark", StringComparison.OrdinalIgnoreCase) >= 0);
                }
                await Task.Delay(1500);
                string state = navigationArgs.IsSuccess
                    ? await browser.CoreWebView2.ExecuteScriptAsync("document.title + ' | atividades exibidas: ' + document.querySelectorAll('.task-row').length + ' | total: ' + document.getElementById('fact-tasks').textContent")
                    : navigationArgs.WebErrorStatus.ToString();
                System.IO.File.AppendAllText(
                    System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CyberStudyHub", "startup.log"),
                    DateTime.Now.ToString("s") + " " + (navigationArgs.IsSuccess ? "OK " : "ERRO ") + state + Environment.NewLine);
            };
            browser.CoreWebView2.WebMessageReceived += SyncTitleBarTheme;
            await browser.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(@"
                (() => {
                    try {
                        const key = 'cyber-study-theme';
                        if (localStorage.getItem(key) === null) localStorage.setItem(key, 'dark');
                    } catch (error) {}
                    function connectTheme() {
                        const root = document.documentElement;
                        function notifyTheme() {
                            window.chrome.webview.postMessage(root.dataset.theme === 'dark' ? 'cyber-theme:dark' : 'cyber-theme:light');
                        }
                        new MutationObserver(notifyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
                        notifyTheme();
                    }
                    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', connectTheme, { once: true });
                    else connectTheme();
                })();
            ");
            browser.Source = localAddress;
        }
        catch (Exception error)
        {
            MessageBox.Show(
                this,
                "Não foi possível iniciar o painel.\n\n" + error.Message,
                "Cyber Study Hub",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Close();
        }
    }

    private void OpenExternalWindow(object sender, CoreWebView2NewWindowRequestedEventArgs args)
    {
        args.Handled = true;
        OpenExternalUrl(args.Uri);
    }

    private void OpenExternalNavigation(object sender, CoreWebView2NavigationStartingEventArgs args)
    {
        Uri uri;
        if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out uri)) return;
        if (uri.IsLoopback) return;

        args.Cancel = true;
        OpenExternalUrl(args.Uri);
    }

    private void OpenExternalUrl(string address)
    {
        Uri uri;
        if (!Uri.TryCreate(address, UriKind.Absolute, out uri)) return;
        if (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeMailto) return;

        Process.Start(new ProcessStartInfo(address) { UseShellExecute = true });
    }

    private Uri StartLocalServer()
    {
        const int port = 4174;
        localServer = new HttpListener();
        localServer.Prefixes.Add("http://127.0.0.1:" + port + "/");
        localServer.Start();
        Task.Run((Func<Task>)ServeRequests);
        return new Uri("http://127.0.0.1:" + port + "/");
    }

    private void LogStartup(string message)
    {
        string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CyberStudyHub");
        Directory.CreateDirectory(folder);
        File.AppendAllText(Path.Combine(folder, "startup.log"), DateTime.Now.ToString("s") + " INFO " + message + Environment.NewLine);
    }

    private async Task ServeRequests()
    {
        while (localServer != null && localServer.IsListening)
        {
            HttpListenerContext context;
            try { context = await localServer.GetContextAsync(); }
            catch (HttpListenerException) { break; }
            catch (ObjectDisposedException) { break; }
            await Task.Run((Action)(() => ServeRequest(context)));
        }
    }

    private void ServeRequest(HttpListenerContext context)
    {
        try
        {
            HttpListenerRequest request = context.Request;
            HttpListenerResponse response = context.Response;
            if (request.HttpMethod != "GET" && request.HttpMethod != "HEAD")
            {
                response.StatusCode = 405;
                response.Headers["Allow"] = "GET, HEAD";
                response.Close();
                return;
            }

            string requested = Uri.UnescapeDataString(request.Url.AbsolutePath).Replace('/', Path.DirectorySeparatorChar);
            if (requested == Path.DirectorySeparatorChar.ToString()) requested = Path.DirectorySeparatorChar + "index.html";
            string root = Path.GetFullPath(contentPath).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
            string file = Path.GetFullPath(Path.Combine(root, requested.TrimStart(Path.DirectorySeparatorChar)));
            if (!file.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(file))
            {
                response.StatusCode = 404;
                response.Close();
                return;
            }

            response.ContentType = GetContentType(Path.GetExtension(file));
            response.Headers["X-Content-Type-Options"] = "nosniff";
            response.Headers["Cache-Control"] = Path.GetFileName(file).Equals("tasks.json", StringComparison.OrdinalIgnoreCase) ? "no-store" : "no-cache";
            if (request.HttpMethod == "HEAD") { response.Close(); return; }
            using (FileStream input = File.OpenRead(file))
            {
                response.ContentLength64 = input.Length;
                input.CopyTo(response.OutputStream);
            }
            response.Close();
        }
        catch
        {
            try { context.Response.Abort(); } catch { }
        }
    }

    private string GetContentType(string extension)
    {
        switch (extension.ToLowerInvariant())
        {
            case ".html": return "text/html; charset=utf-8";
            case ".json": return "application/json; charset=utf-8";
            case ".svg": return "image/svg+xml";
            case ".ico": return "image/x-icon";
            case ".woff2": return "font/woff2";
            case ".css": return "text/css; charset=utf-8";
            case ".js": return "application/javascript; charset=utf-8";
            case ".csv": return "text/csv; charset=utf-8";
            case ".txt": return "text/plain; charset=utf-8";
            default: return "application/octet-stream";
        }
    }
}

