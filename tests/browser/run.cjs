const {test,before,after}=require('node:test')
const {chromium}=require('playwright')
const {openGame}=require('./driver.cjs')

let browser
before(async()=>{
  browser=await chromium.launch({
    executablePath:process.env.CHROME_PATH||undefined,
    args:['--disable-gpu']
  })
})
after(async()=>{await browser?.close()})

const scenarios=[
  ['Meet the driver, ride both rain routes, retake a photo and restore tickets',require('./encore.cjs')],
  ['Quality changes, pause overlay, local frame meter and preferences',require('./display.cjs')],
  ['Free roam, mission menus, street interactions and bay activities',require('./roam.cjs')],
  ['Find the earbuds, collect seals, buy a car and reload',require('./story.cjs')],
  ['Pick up the passenger on both routes and complete the photo assignment',require('./missions.cjs')]
]
for(const [name,scenario] of scenarios){
  test(name,async()=>{
    // Isolate each save and album, including the replay after a page reload.
    const context=await browser.newContext({
      viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true
    })
    try{
      const game=await openGame(await context.newPage())
      await scenario(game)
      game.assertHealthy()
    }finally{
      await context.close()
    }
  })
}
