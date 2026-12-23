// Implementation: SPEC_OLK_MAILREAD, SPEC_OLK_CALENDAR
// Requirements: REQ_OLK_MAILREAD, REQ_OLK_CALENDAR

/**
 * PowerShell helpers shared by the mail and calendar scripts: the Outlook namespace, ISO formatting, address
 * resolution and the account handle. The worker (SPEC_OLK_WORKER) provides the input as `$in` and the session as `$ol`.
 */
export const COMMON_SCRIPT = `
$ErrorActionPreference = 'Stop'
$ns = $ol.Session
function Iso($d) { if (-not $d) { return '' }; ([DateTimeOffset]$d).ToString('o') }
$addrCache = @{}
# Resolving an Exchange address entry is slow, so repeated senders and recipients are answered from a per-call cache
function Addr($key, $resolve) {
    if ($key -and $addrCache.ContainsKey($key)) { return $addrCache[$key] }
    $res = & $resolve
    if ($key) { $addrCache[$key] = $res }
    $res
}
function Smtp($ae, $fallback) {
    try {
        if ($ae -and $ae.Type -eq 'EX') {
            $u = $ae.GetExchangeUser()
            if ($u -and $u.PrimarySmtpAddress) { return [string]$u.PrimarySmtpAddress }
        }
        if ($ae -and $ae.Address) { return [string]$ae.Address }
    } catch { }
    if ($fallback -and $fallback -match '@') { return [string]$fallback }
    return ''
}
# PR_SMTP_ADDRESS through the property accessor is several times cheaper than resolving the address entry
function RecipientSmtp($r) {
    try { $p = [string]$r.PropertyAccessor.GetProperty('http://schemas.microsoft.com/mapi/proptag/0x39FE001E'); if ($p) { return $p } } catch { }
    Smtp $r.AddressEntry $r.Address
}
# The account handle (SPEC_OLK_MAILREAD): the same derivation as Handles.ts; a full StoreID issued earlier still matches
function AcctHandle($storeId) {
    $sha = [Security.Cryptography.SHA256]::Create()
    $bytes = $sha.ComputeHash([Text.Encoding]::UTF8.GetBytes([string]$storeId))
    'a' + (($bytes[0..3] | ForEach-Object { $_.ToString('x2') }) -join '')
}
function IsStore($s, $account) { ([string]$s.StoreID -eq [string]$account) -or ((AcctHandle $s.StoreID) -eq [string]$account) }
function StoreOf($account) { foreach ($s in $ns.Stores) { if (IsStore $s $account) { return $s } }; throw 'PIM:notFound' }
`;
