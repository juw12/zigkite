"""Exercise three buying decisions on a disposable phone browser. Never submits a customer request."""
import argparse
from playwright.sync_api import expect, sync_playwright

MINIMUM = ('Pine Print: $4.00 each, minimum 200 units. Setup $40, freight $20.\n'
           'Cedar Print: $3.60 each, minimum 300 units. Setup $40, freight $50.')
PACK = ('Pine Print: $48 per carton of 24 units, minimum 10 cartons. Setup $0, freight $30.\n'
        'Cedar Print: $2.15 each, minimum 250 units. Setup $0, freight $20.')
UNKNOWN = ('Pine Print: $2.00 each, minimum 200 units. Setup $10. Freight to be confirmed.\n'
           'Cedar Print: $2.25 each, minimum 200 units. Setup $10, freight $25.')


def run(url, engine):
    with sync_playwright() as app:
        browser = getattr(app, engine).launch()
        context = browser.new_context(viewport={'width':390, 'height':844}, has_touch=True, is_mobile=True)
        page = context.new_page()
        page.set_default_timeout(9000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))

        def paste(need, text):
            page.goto(url, wait_until='load')
            page.locator('#units').fill(str(need))
            page.locator('#message').fill(text)
            expect(page.locator('#origin')).to_have_text('')

        paste(200, MINIMUM)
        expect(page.locator('#starts')).to_have_text('Pine Print and Cedar Print.')
        expect(page.locator('#keep')).to_have_text('Compare these two')
        page.locator('#keep').tap()
        expect(page.locator('#finding')).to_have_text('Pine Print needs $310 less cash.')
        print(engine, 'ordinary minimum: pass')

        paste(250, PACK)
        expect(page.locator('#starts')).to_have_text('Cedar Print needs $0.50 less for 250 units.')
        expect(page.locator('#prices')).to_contain_text('$558')
        page.locator('#units').fill('240')
        expect(page.locator('#remarks')).to_contain_text('10 whole packs of 24')
        page.locator('#units').fill('250')
        expect(page.locator('#remarks')).to_contain_text('11 whole packs of 24')
        page.locator('#keep').tap()
        name = page.get_by_label('Product name', exact=True)
        expect(name).to_be_visible(timeout=18000)
        expect(page.locator('input[name=need]:visible')).to_have_attribute('readonly', '')
        name.fill('Fictional whole-pack check')
        page.get_by_role('button', name='Save to my workspace',exact=True).tap()
        expect(page.locator('body')).to_contain_text('Cedar Print needs $0.50 less cash')
        expect(page.locator('body')).to_contain_text('$558')
        page.goto(url.rstrip('/')+'/workspace/',wait_until='domcontentloaded')
        expect(page.locator('body')).to_contain_text('Fictional whole-pack check')
        expect(page.locator('body')).to_contain_text('$557.50')
        expect(page.locator('body')).to_contain_text('$558')
        print(engine, 'whole cartons, quantity update, save and reopen: pass')

        paste(200, UNKNOWN)
        expect(page.locator('#starts')).to_contain_text('No winner yet')
        expect(page.locator('#keep')).to_have_attribute('aria-disabled', 'true')
        assert page.locator('#keep').get_attribute('href') is None
        expect(page.locator('#prices')).to_contain_text('goods only')
        expect(page.locator('#ask')).to_be_visible()
        page.locator('#message').fill(UNKNOWN.replace('Freight to be confirmed', 'Freight $90'))
        expect(page.locator('#keep')).to_have_text('Compare these two')
        page.locator('#keep').tap()
        expect(page.locator('#finding')).to_have_text('Cedar Print needs $15 less cash.')
        print(engine, 'unknown freight held; explicit freight resolves ranking: pass')

        paste(250, PACK.replace(' of 24 units', ''))
        expect(page.locator('#starts')).to_contain_text('Check the order units')
        assert page.locator('#keep').get_attribute('href') is None
        assert not errors, errors
        print(engine, 'ambiguous pack held; no browser errors: pass')
        browser.close()


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('url')
    cli.add_argument('--engine', choices=['chromium','webkit'], default='chromium')
    args = cli.parse_args()
    run(args.url,args.engine)
