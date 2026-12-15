const { baseUrl } = require('../config')

// 仅用于课程本机演示，不能当成正式身份认证。
const modeKey = 'rl.demo'

function isDemo() {
  return wx.getStorageSync(modeKey) === true
}

function identity() {
  return isDemo() ? 'demo' : 'local'
}

function setDemo(value) {
  wx.setStorageSync(modeKey, Boolean(value))
}

function request(path, method = 'GET', data) {
  const owner = identity()
  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + path,
      method,
      data,
      timeout: 8000,
      header: { 'X-User-Id': owner, 'content-type': 'application/json' },
      success(res) {
        if (identity() !== owner) {
          return reject(new Error('数据模式已切换，请刷新'))
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          return resolve(res.data)
        }
        const detail = res.data && res.data.detail
        const hint =
          res.statusCode >= 500
            ? '服务暂时不可用，请稍后再试'
            : typeof detail === 'string'
              ? detail
              : '请检查输入的内容和范围'
        reject(new Error(hint))
      },
      fail(error) {
        reject(
          new Error(
            /timeout/.test(error.errMsg || '')
              ? '请求超时，请重试'
              : '连不上服务，请检查后端和网络'
          )
        )
      }
    })
  })
}

module.exports = {
  request,
  identity,
  isDemo,
  setDemo
}
