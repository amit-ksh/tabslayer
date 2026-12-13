# Pins the Playwright Chromium windows above all others and lays them out side by side
# (physical pixels): the browser on the left, the TABSLAYER window on the right.
param([int]$Width = 1920, [int]$Height = 1016, [int]$PanelWidth = 500, [switch]$Release)
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public class Win {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public static List<IntPtr> All() { var l = new List<IntPtr>(); EnumWindows((h, p) => { if (IsWindowVisible(h)) l.Add(h); return true; }, IntPtr.Zero); return l; }
  public static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
}
'@
[Win]::SetProcessDPIAware() | Out-Null
$TOPMOST = [IntPtr](-1); $NOTOPMOST = [IntPtr](-2)
$wins = @()
foreach ($h in [Win]::All()) {
  $procId = 0; [Win]::GetWindowThreadProcessId($h, [ref]$procId) | Out-Null
  $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
  if (-not $p -or -not $p.Path -or $p.Path -notlike '*ms-playwright*') { continue }
  $title = [Win]::Title($h)
  if ($title) { $wins += [pscustomobject]@{ H = $h; Title = $title; Panel = ($title -like 'TABSLAYER*') } }
}
# Browser first, then the panel, so the panel ends up on top where they overlap.
foreach ($w in ($wins | Sort-Object Panel)) {
  if ($Release) { [Win]::SetWindowPos($w.H, $NOTOPMOST, 0, 0, 0, 0, 0x0003) | Out-Null; continue }
  if ($w.Panel) { [Win]::SetWindowPos($w.H, $TOPMOST, $Width - $PanelWidth - 16, 0, $PanelWidth + 24, $Height, 0x0040) | Out-Null; "panel: $($w.Title)" }
  else { [Win]::SetWindowPos($w.H, $TOPMOST, -8, 0, $Width - $PanelWidth + 16, $Height + 8, 0x0040) | Out-Null; "browser: $($w.Title)" }
}
