"""빌드된 APK의 로컬 리소스만 읽어 터치 입력과 비행 화면을 검사한다."""
import mimetypes
import shutil
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

origin = 'https://appassets.androidplatform.net/'
root = Path(__file__).resolve().parent.parent


def run(browser, apk):
    page = browser.new_page(viewport={'width': 852, 'height': 393}, has_touch=True)
    errors = []
    seen = set()
    allowed = {key[7:] for key in apk.namelist() if key.startswith('assets/')}
    java = (root / 'Flight.java').read_text()

    def local(route):
        url = route.request.url
        name = url.removeprefix(origin)
        if not url.startswith(origin) or name not in allowed or f'case "{name}"' not in java:
            errors.append(url)
            return route.abort()
        seen.add(name)
        mime = mimetypes.guess_type(name)[0] or 'application/octet-stream'
        route.fulfill(content_type=mime, body=apk.read('assets/' + name))

    page.route('**/*', local)
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin + 'index.html')
    page.wait_for_selector('#start:enabled')
    assert not errors, errors
    assert seen == allowed, allowed - seen
    assert page.title() == page.text_content('#menu h1') == '스카이라인'
    assert page.inner_text('#action') == '비행 시작'
    page.tap('#openTour')
    assert page.inner_text('#pair') == '인천 → 도쿄'
    assert page.locator('#stops button:disabled').count() == 11
    page.tap('#depart')
    assert 'ICN → HND' in page.inner_text('#windReadout')
    page.tap('#pause')
    assert page.is_hidden('#extras')
    page.tap('#home')
    assert page.is_visible('#journey')
    assert page.inner_text('#visited') == '0 / 12 구간 완료'
    page.tap('#back')
    page.tap('#openShop')
    assert page.inner_text('#balance') == '400 CR'
    page.tap('#models button:nth-child(3)')
    assert page.is_disabled('#buy')
    page.tap('#models button:nth-child(2)')
    page.tap('#buy')
    assert page.inner_text('#balance') == '400 CR'
    assert page.inner_text('#buy') == '구매 후 장착'
    page.tap('#buy')
    assert page.inner_text('#balance') == '100 CR'
    page.reload()
    page.wait_for_selector('#start:enabled')
    page.tap('#openShop')
    assert page.inner_text('#model') == '블루 델타'
    assert page.is_disabled('#buy')
    page.tap('#models button:first-child')
    page.tap('#buy')
    assert page.inner_text('#balance') == '100 CR'
    page.tap('#back')
    page.tap('#guide')
    assert '접지와 정지' in page.inner_text('#instructions')
    page.tap('#policySwitch')
    assert 'infor-ce' in page.inner_text('#policy')
    page.tap('#policySwitch')
    assert page.is_visible('#instructions')
    page.tap('#dismiss')
    page.tap('#start')
    assert page.inner_text('#phase') == '이륙 대기'
    assert page.is_disabled('#gear')
    assert page.inner_text('#flaps b') == '15°'
    page.tap('#flaps')
    page.wait_for_function("document.querySelector('#flaps b').textContent === '0°'")
    rail = page.locator('#rail').bounding_box()
    page.touchscreen.tap(rail['x'] + 2, rail['y'] - 3)
    page.wait_for_function("document.querySelector('#percent').textContent === '100%'")
    page.wait_for_function("document.querySelector('#phase').textContent === '이륙 활주'")
    page.tap('#pause')
    page.tap('#home')
    page.tap('[data-mode="landing"]')
    page.tap('#wind')
    page.tap('#daytime')
    page.tap('#start')
    assert page.inner_text('#phase') == '최종 접근'
    assert page.inner_text('#flaps b') == '30°'
    assert '측풍' in page.inner_text('#windReadout')
    assert page.is_visible('#guidance') and page.is_disabled('#brake')
    page.tap('#view')
    page.wait_for_selector('#vector')
    page.wait_for_function("parseFloat(document.querySelector('#vector').style.left) > 50")
    page.tap('#view')
    page.tap('#gear')
    page.wait_for_function("document.querySelector('#gear b').textContent !== '내림'")
    page.tap('#pause')
    page.tap('#home')
    page.tap('#daytime')
    page.tap('[data-mode="rings"]')
    page.tap('#start')
    page.tap('#view')
    assert page.inner_text('#viewLabel') == '외부'
    page.tap('#view')
    page.tap('#sound')
    assert page.get_attribute('#sound', 'aria-label') == '소리 켜기'
    client = page.context.new_cdp_session(page)

    def touch(event, points):
        client.send('Input.dispatchTouchEvent', {
            'type': event,
            'touchPoints': [{'id': i, 'x': x, 'y': y} for i, (x, y) in enumerate(points)]
        })

    touch('touchStart', [(101, 312)])
    touch('touchStart', [(101, 312), (757, 318)])
    touch('touchMove', [(123, 302), (757, 318)])
    page.wait_for_selector('#boost.lit')
    assert 'translate' in page.get_attribute('#nub', 'style')
    touch('touchEnd', [])
    page.wait_for_selector('#boost.lit', state='detached')
    page.tap('#pause')
    assert page.inner_text('#tag') == '일시 정지'
    page.tap('#start')
    page.keyboard.down('ArrowDown')
    page.wait_for_selector('#menu', timeout=60000)
    page.keyboard.up('ArrowDown')
    assert page.inner_text('#tag') == '수면 충돌'
    page.tap('#start')
    page.wait_for_selector('#hud')
    assert page.inner_text('#hits') == '0'
    assert not errors, errors
    print(f'APK 리소스 {len(seen)}개, 투어 잠금, 상점 구매와 재장착, 이륙 활주, 측풍 접근, 기어, 플랩, 링 도전, 시점, 소리, 동시 터치, 일시 정지, 재개, 충돌, 재시작 통과')


if __name__ == '__main__':
    with sync_playwright() as playwright, ZipFile(root / 'Skyline.apk') as package:
        chrome = playwright.chromium.launch(
            executable_path=shutil.which('chromium'),
            args=['--enable-unsafe-swiftshader'])
        try:
            run(chrome, package)
        finally:
            chrome.close()
