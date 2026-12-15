const { Builder } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const edge = require('selenium-webdriver/edge');

async function buildDriver(browserName = 'chrome', headless = true) {
  if (browserName === 'edge') {
    const options = new edge.Options();
    if (headless) options.addArguments('--headless=new');
    options.addArguments('--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900', '--disable-gpu');
    options.setBinaryPath('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe');
    const driver = await new Builder().forBrowser('MicrosoftEdge').setEdgeOptions(options).build();
    await driver.manage().setTimeouts({ implicit: 3000, pageLoad: 25000, script: 15000 });
    return driver;
  }

  const options = new chrome.Options();
  if (headless) options.addArguments('--headless=new');
  options.addArguments('--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900', '--disable-gpu');
  options.setBinaryPath('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe');
  const driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  await driver.manage().setTimeouts({ implicit: 3000, pageLoad: 25000, script: 15000 });
  return driver;
}

module.exports = { buildDriver };
