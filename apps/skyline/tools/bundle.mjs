// Windows 자체 러너와 로컬에서 같은 SDK 도구로 Play 번들을 만든다.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync, rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join, resolve} from 'node:path'
import {buildSync} from 'esbuild'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const win = process.platform === 'win32'
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT
const platform = sdk ? join(sdk, 'platforms/android-36') : '.sdk/android-36'
const android = resolve(platform, 'android.jar')
const tools = sdk ? join(sdk, 'build-tools') : '.sdk'
const revision = sdk ? readdirSync(tools).filter(v => /^(35|36)\.\d+\.\d+$/.test(v))
    .sort((a,b) => b.localeCompare(a, 'en', {numeric:true}))[0] : 'android-16'
if (!revision || !existsSync(android)) throw Error('Android SDK 플랫폼 36과 빌드 도구 35 또는 36이 필요합니다.')
const bin = resolve(tools,revision)
const aapt = join(bin,win ? 'aapt2.exe' : 'aapt2')
const run = (cmd, args, cwd) => execFileSync(cmd,args,{cwd,stdio:'inherit'})
const version = '1.18.3'
const sha256 = 'a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29'
const bundletool = resolve(process.env.BUNDLETOOL_JAR || 'out/bundletool-' + version + '.jar')
const bundle = (...args) => run('java',['-jar',bundletool,...args])
const out = resolve('out')
mkdirSync(out,{recursive:true})
if (!existsSync(bundletool) && !process.env.BUNDLETOOL_JAR) {
    const response = await fetch('https://github.com/google/bundletool/releases/download/' + version + '/bundletool-all-' + version + '.jar')
    if (!response.ok) throw Error('bundletool 다운로드 실패 ' + response.status)
    writeFileSync(bundletool,Buffer.from(await response.arrayBuffer()),{flag:'wx'})
}
if (createHash('sha256').update(readFileSync(bundletool)).digest('hex') !== sha256) {
    throw Error('bundletool의 공식 배포본 체크섬이 일치하지 않습니다.')
}

const work = mkdtempSync(join(out,'bundle-'))
const base = join(work,'base')
const assets = join(base,'assets')
const classes = join(work,'classes')
const dex = join(base,'dex')
const compiled = join(work,'compiled.zip')
const linked = join(work,'resources.zip')
const moduleZip = join(work,'base.zip')
const aab = join(work,'unsigned.aab')
try {
    for (const folder of [classes, dex, join(base,'manifest'), join(assets,'art')]) {
        mkdirSync(folder,{recursive:true})
    }
    // WebView에 등록한 정적 리소스만 포함한다. 이전 빌드나 키 파일은 복사하지 않는다.
    for (const [,file] of readFileSync('Flight.java','utf8').matchAll(/case "(art\/[\w.-]+)"/g)) {
        copyFileSync(file,join(assets,file))
    }
    copyFileSync('index.html',join(assets,'index.html'))
    buildSync({entryPoints:['game.js'],bundle:true,minify:true,outfile:join(assets,'game.js')})
    run('javac',['-encoding','UTF-8','-source','8','-target','8','-classpath',android,'-d',classes,'Flight.java'])
    const host = join(classes,'com/uikstudio/skyline')
    const bytecode = readdirSync(host).filter(name => name.endsWith('.class')).map(name => join(host,name))
    run('java',['-cp',join(bin,'lib/d8.jar'),'com.android.tools.r8.D8','--release','--min-api','26',
        '--lib',android,'--output',dex,...bytecode])
    run(aapt,['compile','--dir','res','-o',compiled])
    run(aapt,['link','--proto-format','-I',android,'--manifest','AndroidManifest.xml','-o',linked,compiled])
    run('jar',['xf',linked],base)
    renameSync(join(base,'AndroidManifest.xml'),join(base,'manifest/AndroidManifest.xml'))
    run('jar',['--create','--file',moduleZip,'--no-manifest','-C',base,'.'])
    bundle('build-bundle','--modules='+moduleZip,'--output='+aab)
    bundle('validate','--bundle='+aab)
    const manifest = execFileSync('java',['-jar',bundletool,'dump','manifest','--bundle='+aab],{encoding:'utf8'})
    const ver = JSON.parse(readFileSync('package.json','utf8')).version
    for (const field of ['package="com.uikstudio.skyline"', 'android:targetSdkVersion="36"',
        'android:versionName="'+ver+'"', 'android:minSdkVersion="26"']) {
        if (!manifest.includes(field)) throw Error('번들 설정 확인 필요 ' + field)
    }
    if (/android:(debuggable|testOnly)="true"|<uses-permission/.test(manifest)) {
        throw Error('테스트 설정 또는 추가 권한이 포함되어 있습니다.')
    }
    console.log(manifest)
    copyFileSync(aab,join(out,'skyline-unsigned.aab'))
} finally {
    rmSync(work,{recursive:true,force:true})
}
