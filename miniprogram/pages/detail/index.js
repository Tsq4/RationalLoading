const store = require('../../utils/wishes')
const chart = require('../../utils/heart-chart')
const { decorate, priceToCents, bjDate, time } = require('../../utils/format')

Page({
  data: {
    wish: null,
    editing: false,
    busy: false,
    choice: null,
    score: 80
  },

  async onLoad(options = {}) {
    this.setData({
      wish: null,
      loading: true,
      error: '',
      mode: store.mode()
    })
    try {
      if (!/^[1-9][0-9]*$/.test(options.id)) {
        throw Error('未找到这条心愿')
      }
      const item = await store.request('GET', options.id)
      this.showWish(item, true)
    } catch (e) {
      this.setData({ error: e.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  onShow() {
    this.countdown = setInterval(() => {
      if (this.data.wish?.active) {
        this.setData({ wish: decorate(this.data.wish) })
      }
    }, 1000)
  },

  onHide() {
    clearInterval(this.countdown)
  },

  onUnload() {
    this.onHide()
  },

  showWish(item, drawChart) {
    const history = (item.scores || []).map((entry, index) => ({
      key: index,
      score: entry.score,
      time: time(entry.at)
    }))
    this.setData(
      {
        wish: decorate(item),
        history,
        score: history.length ? history[history.length - 1].score : 80,
        choice: null
      },
      () => {
        if (drawChart) this.drawChart(item.scores || [])
      }
    )
  },

  drawChart(scores) {
    this.createSelectorQuery()
      .select('#heartChart')
      .fields({ node: true, size: true })
      .exec(([result]) => {
        if (result?.node && result.width && result.height) {
          const ratio = wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : 1
          chart.draw(result.node, result.width, result.height, ratio, scores)
        }
      })
  },

  setScore(e) {
    this.setData({ score: e.detail.value })
  },

  async saveScore() {
    await this.changeWish('scores', () => ({ score: this.data.score }))
  },

  choose(e) {
    const choice = e.currentTarget.dataset.action
    const now = bjDate()
    const wish = this.data.wish
    const originalHours =
      (Date.parse(wish.end_at) - Date.parse(wish.start_at)) / 3600000
    this.setData({
      choice,
      error: '',
      hours: String(wish.hours ?? originalHours),
      paid: wish.amount,
      buyDate: now.slice(0, 10),
      buyTime: now.slice(11),
      today: now.slice(0, 10)
    })
  },

  decisionInput(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value })
  },

  cancelChoice() {
    this.setData({ choice: null, error: '' })
  },

  async confirmChoice() {
    await this.changeWish('decision', () => {
      const { choice, hours, paid, buyDate, buyTime } = this.data
      if (choice === 'wait') {
        const value = Number(hours)
        if (!/^\d+$/.test(hours) || value < 1 || value > 720) {
          throw Error('请输入 1～720 的整数小时。')
        }
        return { action: choice, hours: value }
      }
      if (choice === 'drop') {
        return { action: choice }
      }
      const price = priceToCents(paid)
      if (price === null) {
        throw Error('请填写有效的实付金额。')
      }
      return {
        action: 'buy',
        paid_cents: price,
        bought_at: buyDate + 'T' + buyTime + ':00+08:00'
      }
    })
  },

  async changeWish(operation, payload) {
    if (this.data.busy || !this.data.wish?.active) {
      return
    }
    this.setData({ busy: true, error: '' })
    try {
      const item = await store.request(
        'POST',
        this.data.wish.id,
        payload(),
        operation
      )
      this.showWish(item, operation === 'scores')
    } catch (e) {
      this.setData({ error: e.message })
    } finally {
      this.setData({ busy: false })
    }
  },

  edit() {
    const w = this.data.wish
    this.setData({
      editing: !this.data.editing,
      error: '',
      form: {
        name: w.name,
        price: w.amount,
        reason: w.reason
      }
    })
  },

  input(e) {
    this.setData({
      form: {
        ...this.data.form,
        [e.currentTarget.dataset.key]: e.detail.value
      }
    })
  },

  async save() {
    if (this.data.busy) {
      return
    }
    this.setData({ busy: true, error: '' })
    try {
      const item = await store.request(
        'PATCH',
        this.data.wish.id,
        store.fields(this.data.form)
      )
      this.setData({ wish: decorate(item), editing: false })
    } catch (e) {
      this.setData({ error: e.message })
    } finally {
      this.setData({ busy: false })
    }
  },

  openReview() {
    const wish = this.data.wish
    if (wish?.status === 'bought') {
      wx.navigateTo({ url: '/pages/review/index?id=' + wish.id })
    }
  },

  backToList() {
    wx.switchTab({ url: '/pages/list/index' })
  }
})
