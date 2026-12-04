// Windows launcher: embeds index.html and opens it in an Edge app window.
// Build (no install needed, uses the C# compiler that ships with Windows):
//   C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /out:CommanderSwipe.exe /resource:index.html,index.html launcher.cs
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

class Program
{
    static void Main()
    {
        // Fixed path so the browser keeps the same saved swipes (localStorage is per file path).
        var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CommanderSwipe");
        Directory.CreateDirectory(dir);
        var page = Path.Combine(dir, "index.html");
        using (var src = Assembly.GetExecutingAssembly().GetManifestResourceStream("index.html"))
        using (var dst = File.Create(page)) src.CopyTo(dst); // overwrite so a newer exe ships its newer page

        var url = new Uri(page).AbsoluteUri;
        try { Process.Start("msedge", "--app=\"" + url + "\" --window-size=1000,820"); }
        catch { Process.Start(url); } // no Edge: fall back to the default browser
    }
}
