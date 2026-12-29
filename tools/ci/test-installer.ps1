# Cài bộ cài vừa tạo trên Windows, thử lúc chưa có key, key của máy khác và key đúng. Chạy trong GitHub Actions.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
New-Item -ItemType Directory -Force anh | Out-Null
$exe = "$env:LOCALAPPDATA/Programs/ThueTNCN/ThueTNCN.exe"
$data = "$env:APPDATA/ThueTNCN"
$keys = "$env:RUNNER_TEMP/khoa-thu"

function Open-App($name) {
  $app = Start-Process $exe -PassThru
  Start-Sleep 15
  if ($app.HasExited) { throw "Ứng dụng tự thoát với mã $($app.ExitCode)" }
  $app.Refresh()
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $image = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  [System.Drawing.Graphics]::FromImage($image).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $image.Save("$PWD/anh/$name.png")
  $title = $app.MainWindowTitle
  Get-Process ThueTNCN | Stop-Process -Force
  Start-Sleep 2
  $title
}

$setup = Get-Item dist/CaiDat-*.exe
"Bộ cài: $($setup.Name), $([math]::Round($setup.Length / 1MB)) MB"
$done = Start-Process $setup /S -Wait -PassThru
if ($done.ExitCode) { throw "Bộ cài báo lỗi $($done.ExitCode)" }

$title = Open-App '1-chua-co-key'
if ($title -notlike 'Kích hoạt*') { throw "Chưa kích hoạt mà mở được: $title" }

node tools/license/license-tool.js issue 11111111-2222-3333-4444-555555555555 "$data/license.key" --folder $keys | Out-Null
if ($LASTEXITCODE) { throw 'Không tạo được key thử' }
$title = Open-App '2-key-may-khac'
if ($title -notlike 'Kích hoạt*') { throw "Key của máy khác mà mở được: $title" }

$uuid = (Get-CimInstance Win32_ComputerSystemProduct).UUID
node tools/license/license-tool.js issue $uuid "$data/license.key" --folder $keys | Out-Null
if ($LASTEXITCODE) { throw 'Không tạo được key đúng' }
$title = Open-App '3-da-kich-hoat'
if ($title -ne 'Quản lý Thuế TNCN') { throw "Key đúng mà không mở được: $title" }
'Đạt: chưa có key và key máy khác đều bị chặn, key đúng thì mở được.'
