// Optional UI smoke test. Serve the checkout and pass its root URL.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')

async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH})
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(4000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') console.error(m.text(),m.location()),errors.push(m.text())})
    await page.goto(process.argv[2])
    await page.locator('.workshop-link').click()
    await page.waitForSelector('.car')
    if(process.env.PREVIEW) await page.screenshot({path:process.env.PREVIEW,fullPage:true})
    for(const width of [1280,360]){
      await page.setViewportSize({width,height:900})
      for(const link of await page.locator('nav a').all()){
        await link.click()
        await page.waitForSelector('nav [aria-current]')
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      }
      await page.locator('nav a').first().click()
      await page.locator('.car.clubman').click()
      await page.waitForSelector('.car.clubman:only-child')
      await page.selectOption('#scope','all')
      await page.waitForSelector('.car.cooper-s')
    }
    await page.route('**/workshop/data/**/*.json',async route=>{
      const res=await route.fetch()
      let data=await res.json()
      const url=route.request().url()
      const id=url.includes('/clubman/')?'test1':'test2'
      if(url.endsWith('shared.json')){
        data.people=[{id:'tester',name:'Tester'}]
        data.catalogue=[{id:'wheel',name:'Wheel',category:'Wheels and tyres',references:data.references}]
      }
      if(url.endsWith('tasks.json')) data=[{id,title:'Test '+id,category:'Paint',status:'Not started',assigned:['tester'],parts:[],dependsOn:[],planned:['2027-01-01','2027-01-03']}]
      if(url.endsWith('inventory.json')) data=[{id:id+'p',catalogueId:'wheel',required:4,owned:1,ready:1,installed:0,ordered:1,verification:'Confirmed',action:'Buy new'}]
      await route.fulfill({json:data})
    })
    await page.reload()
    await page.waitForSelector('.car')
    async function open(tab){await page.locator('nav a[href$="/'+tab+'"]').click()}
    await open('tasks')
    await page.fill('input','test2')
    await page.waitForSelector('details:only-of-type')
    await open('parts')
    await page.getByText(/2 × Wheel/).first().waitFor()
    await open('timeline')
    await page.getByText(/Possible overlap with test2/).waitFor()
    await page.selectOption('.filters select','forecast')
    await page.getByText(/No dates recorded/).waitFor()
    await open('people')
    await page.getByText(/2 open assignments/).waitFor()
    assert.deepEqual(errors,[])
    console.log('Workshop browser checks passed')
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
