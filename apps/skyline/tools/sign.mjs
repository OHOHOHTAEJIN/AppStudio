// 서명 단계에서는 패키지 설치나 네트워크 접근 없이 JDK와 검증한 번들 도구만 사용한다.
import {execFileSync} from 'node:child_process'
import {createHash,X509Certificate} from 'node:crypto'
import {mkdirSync,mkdtempSync,copyFileSync,readFileSync,writeFileSync,rmSync,realpathSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const env = process.env
if (!env.SKYLINE_UPLOAD_KEYSTORE || !env.SKYLINE_STORE_PASSWORD) {
    throw Error('업로드 키가 지정되지 않았습니다. 디버그 키로 대체하지 않습니다.')
}
const keystore = realpathSync(env.SKYLINE_UPLOAD_KEYSTORE)
const alias = env.SKYLINE_UPLOAD_ALIAS || 'skyline-upload'
if (/debug/i.test(alias) || /debug\.(jks|keystore|p12)$/i.test(keystore)) throw Error('디버그 키 사용 금지')
const storeArgs = ['-keystore',keystore,'-storepass:env','SKYLINE_STORE_PASSWORD']
const cert = new X509Certificate(execFileSync('keytool',['-exportcert',...storeArgs,'-alias',alias]))
if (/CN\s*=\s*Android\s*Debug/i.test(cert.subject) || Date.parse(cert.validTo) < Date.now()) {
    throw Error('디버그 인증서 또는 만료된 인증서입니다.')
}
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const tool = resolve(env.BUNDLETOOL_JAR || 'out/bundletool-1.18.3.jar')
if (hash(tool) !== 'a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29') {
    throw Error('bundletool 체크섬 불일치')
}
const run = (command,args) => execFileSync(command,args,{stdio:'inherit'})
const temp = mkdtempSync(resolve('out/sign-'))
const dest = resolve('out/play')
const file = 'skyline-release.aab'
const signed = join(temp,file)
try {
    const keyPass = env.SKYLINE_KEY_PASSWORD ? 'SKYLINE_KEY_PASSWORD' : 'SKYLINE_STORE_PASSWORD'
    run('jarsigner',[...storeArgs,'-keypass:env',keyPass,'-signedjar',signed,'out/skyline-unsigned.aab',alias])
    run('jarsigner',['-verify','-strict',...storeArgs,signed,alias])
    run('java',['-jar',tool,'validate','--bundle='+signed])
    mkdirSync(dest,{recursive:true})
    copyFileSync(signed,join(dest,file))
    writeFileSync(join(dest,'skyline-upload-cert.pem'),cert.toString()+'\n')
    writeFileSync(join(dest,'SHA256SUMS'),hash(signed)+'  '+file+'\n')
    console.log('업로드 인증서 SHA-256',cert.fingerprint256)
    console.log('서명된 AAB SHA-256',hash(signed))
} finally {
    rmSync(temp,{recursive:true,force:true})
}
