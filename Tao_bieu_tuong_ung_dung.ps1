# Tạo lối tắt "Thuế TNCN e5" có biểu tượng logo trên màn hình nền.
# Lối tắt mở phần mềm trong cửa sổ riêng (không thanh địa chỉ, không tab) bằng Chrome hoặc Edge,
# dữ liệu vẫn nằm trong cùng trình duyệt như khi mở bằng index.html.
# Nếu di chuyển thư mục phần mềm sang nơi khác, hãy chạy lại file này.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$index = Join-Path $root 'index.html'
$icon  = Join-Path $root 'assets\app.ico'
if (-not (Test-Path $index)) { Write-Host 'Khong tim thay index.html canh file nay.'; exit 1 }
if (-not (Test-Path $icon))  { Write-Host 'Khong tim thay assets\app.ico.'; exit 1 }

# Dung duong dan ngan (8.3) neu co, de tranh loi khi thu muc co chu co dau
function Get-ShortPath([string]$p) {
  try { $fso = New-Object -ComObject Scripting.FileSystemObject
        if (Test-Path $p -PathType Container) { return $fso.GetFolder($p).ShortPath } else { return $fso.GetFile($p).ShortPath } }
  catch { return $p }
}
$rootShort = Get-ShortPath $root
$iconShort = Get-ShortPath $icon

$candidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
$uri = ([System.Uri]$index).AbsoluteUri

# Windows khong luu duoc truc tiep lối tắt có tên tiếng Việt qua WScript.Shell:
# tao bang ten khong dau trong thu muc tam, sau do sao chep sang ten tieng Viet.
$tmp = Join-Path $env:TEMP 'Thue_TNCN_e5_tmp.lnk'
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($tmp)
if ($browser) {
  $lnk.TargetPath = $browser
  $lnk.Arguments = "--app=`"$uri`""
} else {
  $lnk.TargetPath = $index
}
$lnk.WorkingDirectory = $rootShort
$lnk.IconLocation = "$iconShort,0"
$lnk.Description = 'Quan ly Thue TNCN e5'
$lnk.Save()

$name = 'Thu' + [char]0x1EBF + ' TNCN e5.lnk'   # "Thuế TNCN e5.lnk"
$desktop = [Environment]::GetFolderPath('Desktop')
foreach ($dir in @($desktop, $root)) {
  Copy-Item -LiteralPath $tmp -Destination (Join-Path $dir $name) -Force
}
Remove-Item -LiteralPath $tmp -Force

if ($browser) { Write-Host "Da tao loi tat tren man hinh nen (cua so rieng, dung $([IO.Path]::GetFileName($browser)))." }
else { Write-Host 'Khong thay Chrome/Edge: loi tat se mo bang trinh duyet mac dinh (co bieu tuong logo).' }
