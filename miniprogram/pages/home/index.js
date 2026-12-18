const drafts = require('../../utils/drafts')
const store = require('../../utils/wishes')
const { categories } = require('../../utils/format')

const blank = () => ({
  name: '',
  price: '',
  reason: '',
  category: categories[0],
  score: 80
})

Page({
  data: {
    form: blank(),
    categories,
    busy: false,
    error: ''
  },

  onLoad() {
    this.forms = {}
  },

  onShow() {
    const app = getApp()
    const demo = store.isDemo()
    // 切换清单时暂存还没提交的表单，避免把个人输入带到演示区。
    if (this.demo !== undefined && this.demo !== demo) {
      this.forms[this.demo] = this.data.form
      this.setData({ form: this.forms[demo] || blank(), error: '' })
    }
    this.demo = demo
    this.setData({ mode: store.mode(), count: drafts.all().length })
    if (app.selectedDraft) {
      const form = drafts.all().find((d) => d.id === app.selectedDraft)
      if (form) {
        this.setData({ form, error: '' })
      }
      app.selectedDraft = null
    } else if (
      this.data.form.id &&
      !drafts.all().some((d) => d.id === this.data.form.id)
    ) {
      this.setData({ form: blank() })
    }
  },

  input(e) {
    const key = e.currentTarget.dataset.key
    const v = e.detail.value
    this.setData({
      form: {
        ...this.data.form,
        [key]: key === 'category' ? categories[v] : v
      }
    })
  },

  list() {
    wx.switchTab({ url: '/pages/list/index' })
  },

  save() {
    try {
      if (!this.data.form.name.trim()) {
        throw Error('先给草稿起个名字')
      }
      drafts.save(this.data.form)
      this.setData({
        form: blank(),
        count: drafts.all().length,
        error: ''
      })
      wx.showToast({ title: '已存到我的草稿' })
    } catch (e) {
      this.setData({ error: e.message })
    }
  },

  async submit() {
    if (this.data.busy) {
      return
    }
    const f = this.data.form
    this.setData({ busy: true, error: '' })
    try {
      await store.request('POST', null, {
        ...store.fields(f),
        category: f.category,
        score: f.score
      })
      if (this.data.form !== f && this.data.form.id !== f.id) {
        return
      }
      this.setData({ form: blank() })
      if (f.id) {
        drafts.remove(f.id)
      }
      this.setData({ count: drafts.all().length })
      getApp().showAllWishes = true
      this.list()
    } catch (e) {
      this.setData({ error: e.message })
    } finally {
      this.setData({ busy: false })
    }
  }
})
