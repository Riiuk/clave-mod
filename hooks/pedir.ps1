param([Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9][a-z0-9._-]{0,60}$')][string]$Nombre)
# Windows: pide la clave en una ventana propia (casilla de contraseña) y la guarda en %USERPROFILE%\.claves\<nombre>.
# No escribe nada en la salida: lo que se pega no pasa por Claude Code. Códigos: 0 guardada, 3 cancelada, 4 no se pudo guardar.
$ErrorActionPreference = 'Stop'
try {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    [System.Windows.Forms.Application]::EnableVisualStyles()

    $ventana = New-Object System.Windows.Forms.Form
    $ventana.Text = "Clave «$Nombre»"
    $ventana.ClientSize = New-Object System.Drawing.Size(420, 138)
    $ventana.StartPosition = 'CenterScreen'
    $ventana.FormBorderStyle = 'FixedDialog'
    $ventana.MaximizeBox = $false
    $ventana.MinimizeBox = $false
    $ventana.TopMost = $true

    $texto = New-Object System.Windows.Forms.Label
    $texto.Text = 'Pega la clave y pulsa Guardar. No se ve al pegarla: es a propósito.'
    $texto.SetBounds(16, 16, 388, 22)

    $casilla = New-Object System.Windows.Forms.TextBox
    $casilla.UseSystemPasswordChar = $true
    $casilla.AccessibleName = "Clave $Nombre"
    $casilla.SetBounds(16, 46, 388, 24)

    $guardar = New-Object System.Windows.Forms.Button
    $guardar.Text = 'Guardar'
    $guardar.DialogResult = [System.Windows.Forms.DialogResult]::OK
    $guardar.SetBounds(216, 92, 90, 30)

    $cancelar = New-Object System.Windows.Forms.Button
    $cancelar.Text = 'Cancelar'
    $cancelar.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
    $cancelar.SetBounds(314, 92, 90, 30)

    $ventana.Controls.AddRange(@($texto, $casilla, $guardar, $cancelar))
    $ventana.AcceptButton = $guardar
    $ventana.CancelButton = $cancelar
    $ventana.Add_Shown({ $ventana.Activate(); [void]$casilla.Focus() })

    $respuesta = $ventana.ShowDialog()
    $valor = $casilla.Text.Trim()
    $ventana.Dispose()
    if ($respuesta -ne [System.Windows.Forms.DialogResult]::OK -or $valor -eq '') { exit 3 }

    $carpeta = Join-Path $env:USERPROFILE '.claves'
    [void](New-Item -ItemType Directory -Path $carpeta -Force)
    # Solo este usuario: sin permisos heredados.
    $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    [void](& icacls.exe $carpeta /inheritance:r /grant:r "*${sid}:(OI)(CI)F")
    if ($LASTEXITCODE -ne 0) { exit 4 }

    $destino = Join-Path $carpeta $Nombre
    $temporal = Join-Path $carpeta ('.tmp.' + [guid]::NewGuid().ToString('N'))
    try {
        [System.IO.File]::WriteAllText($temporal, $valor, (New-Object System.Text.UTF8Encoding $false))
        Move-Item -LiteralPath $temporal -Destination $destino -Force
    } finally {
        if (Test-Path -LiteralPath $temporal) { Remove-Item -LiteralPath $temporal -Force }
    }
    exit 0
} catch {
    exit 4
}
