param([switch]$InitializeKey)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# 자체 러너에서만 현재 서비스 계정의 DPAPI로 키 저장소 비밀번호를 보호한다.
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:GITHUB_REPOSITORY -ne 'OHOHOHTAEJIN/AppStudio' -or
    $env:GITHUB_REF -ne 'refs/heads/main' -or $env:RUNNER_NAME -ne 'AppStudio-Win11') {
    throw '지정한 AppStudio 자체 러너의 main에서만 서명할 수 있습니다.'
}

try {
    if (-not $env:SKYLINE_UPLOAD_KEYSTORE) {
        if ($env:SKYLINE_STORE_PASSWORD -or $env:SKYLINE_UPLOAD_ALIAS -or $env:SKYLINE_KEY_PASSWORD) {
            throw '업로드 키 설정이 불완전합니다.'
        }
        $dir = Join-Path $env:LOCALAPPDATA 'AppStudio\skyline'
        $key = Join-Path $dir 'upload.p12'
        $secret = Join-Path $dir 'password.dpapi'
        $env:SKYLINE_UPLOAD_KEYSTORE = $key
        $env:SKYLINE_UPLOAD_ALIAS = 'skyline-upload'
        if (-not (Test-Path -LiteralPath $dir)) {
            if (-not $InitializeKey) { throw '업로드 키가 없습니다. 기존 키를 복구하거나 최초 등록 시에만 초기화를 선택하세요.' }
            $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
            $acl = New-Object Security.AccessControl.DirectorySecurity
            $acl.SetAccessRuleProtection($true, $false)
            $rule = New-Object Security.AccessControl.FileSystemAccessRule($sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow')
            $acl.AddAccessRule($rule)
            [void][IO.Directory]::CreateDirectory($dir, $acl)
            $bytes = New-Object byte[] 36
            $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
            $env:SKYLINE_STORE_PASSWORD = [Convert]::ToBase64String($bytes)
            $protected = ConvertTo-SecureString -String $env:SKYLINE_STORE_PASSWORD -AsPlainText -Force | ConvertFrom-SecureString
            [IO.File]::WriteAllText($secret, $protected)
            & keytool.exe -genkeypair -keystore $key -storetype PKCS12 -alias skyline-upload -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Skyline Upload' -storepass:env SKYLINE_STORE_PASSWORD
            if ($LASTEXITCODE -ne 0) { throw '최초 업로드 키 생성 실패' }
            Write-Host '자체 러너의 서비스 계정에 새 업로드 키를 저장했습니다.'
        } else {
            if (-not (Test-Path -LiteralPath $key -PathType Leaf) -or -not (Test-Path -LiteralPath $secret -PathType Leaf)) {
                throw '키 보관 폴더가 불완전합니다. 기존 키를 덮어쓰지 않고 중단합니다.'
            }
            $secure = ConvertTo-SecureString -String ([IO.File]::ReadAllText($secret))
            $env:SKYLINE_STORE_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
        }
    }
    & node tools/sign.mjs
    if ($LASTEXITCODE -ne 0) { throw '서명 또는 검증에 실패했습니다.' }
} finally {
    $env:SKYLINE_STORE_PASSWORD = $null
    $env:SKYLINE_KEY_PASSWORD = $null
}
