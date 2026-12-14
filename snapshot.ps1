# Снимает снимок данных из работающего бэкенда для демо-версии (Vercel).
# Для каждой роли логинится и вызывает все эндпоинты, которые использует фронт.
# Результат — demo/src/lib/mock-data.json

$ErrorActionPreference = "Stop"
$base = "http://localhost:49532"

# Демо-аккаунты (из текущей БД)
$accounts = @{
    student = @{ fullName = "Чебаевский Карим Александрович"; accessCode = "ABC123" }
    parent  = @{ fullName = "Майорова Людмила Леонидовна"; accessCode = "ABC123" }
    teacher = @{ fullName = "Китунович Элеонора Станиславовна"; accessCode = "ABC123" }
    admin   = @{ fullName = "Админ"; accessCode = "ABC123" }
}

function Post-Json($url, $body, $headers = @{}) {
    $json = $body | ConvertTo-Json -Depth 6
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    return Invoke-RestMethod -Uri $url -Method Post -ContentType "application/json; charset=utf-8" -Body $bytes -Headers $headers
}

function Get-Safe($url, $headers) {
    try {
        return Invoke-RestMethod -Uri $url -Headers $headers -TimeoutSec 60
    } catch {
        Write-Host "  пропуск $url -> $([int]$_.Exception.Response.StatusCode)" -ForegroundColor DarkYellow
        return $null
    }
}

$snapshot = [ordered]@{}

# ---- Вход ----
Write-Host "Логин по ролям..."
$tokens = @{}
$logins = [ordered]@{}
foreach ($role in $accounts.Keys) {
    $l = Post-Json "$base/api/Auth/login" $accounts[$role]
    $tokens[$role] = $l.token
    $logins[$role] = $l
    Write-Host "  $role -> userId=$($l.userId) role=$($l.role) $($l.fullName)"
}
$snapshot["logins"] = $logins

# Хелпер: снимок с токеном конкретной роли
function Snap($role) { return @{ Authorization = "Bearer $($tokens[$role])" } }

# ---- Общие справочники ----
Write-Host "Справочники..."
$snapshot["subjects"]  = Get-Safe "$base/api/Subjects/all" (Snap "admin")
$snapshot["classes"]   = Get-Safe "$base/api/Classes/all" (Snap "admin")
$snapshot["students"]  = Get-Safe "$base/api/Users/students" (Snap "admin")
$snapshot["teachers"]  = Get-Safe "$base/api/Users/teachers" (Snap "admin")
$snapshot["academicYear"] = Get-Safe "$base/api/AcademicYears/current" (Snap "admin")
$snapshot["institutions"] = Get-Safe "$base/api/Institutions/public" (Snap "admin")

# ---- Ученик: Карим (25) ----
Write-Host "Данные ученика..."
$snapshot["student"] = [ordered]@{}
$snapshot["student"]["grades"]        = Get-Safe "$base/api/Grades/user/25" (Snap "student")
$snapshot["student"]["scheduleClass55"] = Get-Safe "$base/api/Schedules/by-class/55" (Snap "student")
$snapshot["student"]["atRisk"]        = Get-Safe "$base/api/Analytics/at-risk" (Snap "student")
$snapshot["student"]["forecast"]      = Get-Safe "$base/api/Analytics/forecast" (Snap "student")
$snapshot["student"]["finalGrades"]   = Get-Safe "$base/api/FinalGrades/user/25" (Snap "student")
$snapshot["student"]["aiAnalysis"]    = Get-Safe "$base/api/Ai/analysis" (Snap "student")
$snapshot["student"]["aiGreeting"]    = Get-Safe "$base/api/Ai/greeting" (Snap "student")
$hwUrl = $base + "/api/Homeworks/by-class/55?start=2026-09-01" + [char]38 + "end=2027-05-31"
$snapshot["student"]["homeworks55"]   = Get-Safe $hwUrl (Snap "student")

# ---- Родитель: Майорова (513) -> Карим (25) ----
Write-Host "Данные родителя..."
$snapshot["parent"] = [ordered]@{}
$snapshot["parent"]["children"]     = Get-Safe "$base/api/Parent/children" (Snap "parent")
$snapshot["parent"]["grades25"]     = Get-Safe "$base/api/Grades/user/25" (Snap "parent")
$snapshot["parent"]["atRisk"]       = Get-Safe "$base/api/Analytics/at-risk" (Snap "parent")
$snapshot["parent"]["aiAdvice"]     = Get-Safe "$base/api/Ai/parent-advice" (Snap "parent")
$snapshot["parent"]["aiGreeting"]   = Get-Safe "$base/api/Ai/parent-greeting" (Snap "parent")
$snapshot["parent"]["forecast25"]   = Get-Safe "$base/api/Analytics/forecast`?userId=25" (Snap "parent")
$snapshot["parent"]["finalGrades25"] = Get-Safe "$base/api/FinalGrades/user/25" (Snap "parent")
$snapshot["parent"]["homeworks55"]  = Get-Safe $hwUrl (Snap "parent")

# ---- Учитель: Китунович (26) ----
Write-Host "Данные учителя..."
$snapshot["teacher"] = [ordered]@{}
$snapshot["teacher"]["subjects"]   = Get-Safe "$base/api/Teachers/26/subjects" (Snap "teacher")
$snapshot["teacher"]["schedule"]   = Get-Safe "$base/api/Schedules/by-teacher/$([uri]::EscapeDataString($accounts.teacher.fullName))" (Snap "teacher")
$snapshot["teacher"]["atRisk"]     = Get-Safe "$base/api/Analytics/at-risk" (Snap "teacher")
$snapshot["teacher"]["classOverview55"] = Get-Safe "$base/api/Analytics/class/55" (Snap "teacher")
# Журнал: по каждому предмету и классу — маленькая выборка нужных классов
$teacherSubjects = $snapshot["teacher"]["subjects"]
$journal = [ordered]@{}
foreach ($sub in $teacherSubjects) {
    foreach ($cls in @(55, 50, 48)) {
        $key = "${cls}_$($sub.id)"
        $j = Get-Safe "$base/api/Journal/class/$cls/subject/$($sub.id)" (Snap "teacher")
        if ($j -and $j.Count -gt 0) { $journal[$key] = $j }
    }
}$snapshot["teacher"]["journal"] = $journal

# Итоговый борд (четвертные/годовые) по тем же предметам и классам
$finalsBoard = [ordered]@{}
foreach ($sub in $teacherSubjects) {
    foreach ($cls in @(55, 50, 48)) {
        $key = "${cls}_$($sub.id)"
        $b = Get-Safe "$base/api/FinalGrades/board/class/$cls/subject/$($sub.id)" (Snap "teacher")
        if ($b -and $b.Count -gt 0) { $finalsBoard[$key] = $b }
    }
}
$snapshot["teacher"]["finalsBoard"] = $finalsBoard

# ---- Админ ----
Write-Host "Данные админа..."
$snapshot["admin"] = [ordered]@{}
$snapshot["admin"]["parents"] = Get-Safe "$base/api/Parent/all" (Snap "admin")
$snapshot["admin"]["links"]   = Get-Safe "$base/api/Parent/children" (Snap "admin")
$snapshot["admin"]["academicYear"] = $snapshot["academicYear"]
$snapshot["admin"]["stats"] = Get-Safe "$base/api/Analytics/stats" (Snap "admin")

# ---- Сохраняем ----
$outDir = "D:\SchoolDiary\SchoolDiary\Frontend\demo\src\lib"
New-Item -ItemType Directory -Path $outDir -Force | Out-Null
$outFile = Join-Path $outDir "mock-data.json"

# Внимание: ConvertTo-Json в PowerShell 5.1 оборачивает массивы в {value:[...], Count:N}.
# Поэтому после записи запускаем fix_snapshot.mjs — он снимает обёртки (Node чистит JSON).
$json = $snapshot | ConvertTo-Json -Depth 8 -Compress
[System.IO.File]::WriteAllText($outFile, $json, [System.Text.UTF8Encoding]::new($false))

node (Join-Path $PSScriptRoot "fix_snapshot.mjs") $outFile

$size = [math]::Round((Get-Item $outFile).Length / 1KB, 1)
Write-Host "Сохранено: $outFile ($size КБ)"
