import asyncio, glob
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1080,'height':1920})
        for f in sorted(glob.glob('f?.html')):
            await pg.goto('file:///home/claude/scratch/build/'+f); await pg.wait_for_timeout(500)
            await pg.evaluate("document.fonts.ready")
            await pg.screenshot(path='frames/'+f.replace('.html','.png'))
        await b.close()
asyncio.run(main())
