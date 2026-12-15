const { By, until } = require('selenium-webdriver');

class FilmHubPages {
  constructor(driver, baseUrl) {
    this.driver = driver;
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async open(route = '/') {
    await this.driver.get(`${this.baseUrl}${route}`);
    await this.driver.sleep(600);
  }

  async waitForText(snippet, timeoutMs = 10000) {
    await this.driver.wait(async () => {
      const txt = await this.driver.findElement(By.tagName('body')).getText();
      return txt.includes(snippet);
    }, timeoutMs, `Timed out waiting for text: "${snippet}"`);
  }

  async waitForUrlContains(part, timeoutMs = 10000) {
    await this.driver.wait(until.urlContains(part), timeoutMs, `URL did not contain "${part}"`);
  }

  async setViewport(width, height) {
    await this.driver.manage().window().setRect({ width, height, x: 0, y: 0 });
    await this.driver.sleep(350);
  }

  async hasHorizontalOverflow() {
    return this.driver.executeScript(
      'return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;'
    );
  }

  async checkBrokenImages() {
    return this.driver.executeScript(`
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src || i.alt || 'img');
    `);
  }

  async getBodyText() {
    return this.driver.findElement(By.tagName('body')).getText();
  }
}

module.exports = { FilmHubPages };
