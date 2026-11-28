import './styles.css'
import { App } from './app'

const mount = document.getElementById('app')

if (!mount) {
  throw new Error('DotBreath mount point is missing.')
}

try {
  new App(mount)
} catch (error) {
  console.error(error)
  const fatal = document.createElement('div')
  fatal.className = 'fatal'
  const mark = document.createElement('div')
  mark.className = 'fatal-mark'
  mark.textContent = '◉'
  const title = document.createElement('h1')
  title.textContent = 'DotBreath 无法启动'
  const message = document.createElement('p')
  message.textContent = error instanceof Error ? error.message : '未知错误'
  const hint = document.createElement('p')
  hint.className = 'fatal-hint'
  hint.textContent = '请使用最新版 Chrome / Edge / Firefox / Safari，并确认 JavaScript 未被拦截。'
  fatal.append(mark, title, message, hint)
  mount.replaceChildren(fatal)
}
