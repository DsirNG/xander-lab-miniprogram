const fs = require('fs'), path = require('path'), ts = require('typescript')
const rows = `会话列表响应格式错误|Invalid conversation list response
服务暂时不可用|Service temporarily unavailable
未登录或登录已过期|Please sign in again
上传响应格式错误|Invalid upload response
上传失败|Upload failed
精选|Featured
立即执行|Run now
暂停|Pause
恢复|Resume
取消|Cancel
删除|Delete
一次性|One time
队列|Queue
计划操作|Plan actions
触发|Trigger
下次运行|Next run
掘金|Juejin
博客|Blogs
搜索文章、标签或关键词|Search articles, tags or keywords
清除|Clear
全部|All
清除筛选|Clear filters
正在加载文章...|Loading articles…
没有找到相关文章|No matching articles
换个关键词或清除筛选条件试试|Try another keyword or clear your filters
查看全部文章|View all articles
加载中...|Loading…
已展示全部文章|All articles shown
文章列表加载失败|Unable to load articles
写一篇技术博客|Write a technical blog post
搜索并整理资料|Research and organize information
我有一个问题|I have a question
最近对话|Recent conversations
有什么问题，随时问我...|Ask me anything…
停止|Stop
生成失败，请重试|Generation failed. Try again.
对话同步失败|Unable to sync conversation
内部工具|Internal tool
会话列表加载失败|Unable to load conversations
会话加载失败|Unable to load conversation
发送失败|Message could not be sent
发送失败，请重试|Message could not be sent. Try again.
已请求停止|Stop requested
取消失败|Unable to cancel
退出对话|Leave conversation
分享对话|Share conversation
复制对话内容分享|Copy conversation to share
我|Me
助手|Assistant
复制失败，请重试|Copy failed. Try again.
智能体会话|Agent conversation
正在使用工具：|Using tool: 
思考过程|Thinking
我们先从哪里开始呢？|Where shall we start?
工具执行完成|Tool completed
（空回复）|(Empty response)
计划|Plans
正在同步计划...|Syncing plans…
登录后查看定时发文计划|Sign in to view publishing plans
登录后可使用博客智能体的定时发文能力|Sign in to schedule posts with the blog agent
去登录|Sign in
新建|New
正在加载计划...|Loading plans…
还没有定时发文计划|No publishing plans yet
创建一个计划，让博客智能体按主题自动生成并发布文章|Create a plan to generate and publish articles by topic
新建计划|New plan
已展示全部计划|All plans shown
计划列表加载失败|Unable to load plans
已暂停|Paused
已恢复|Resumed
取消计划|Cancel plan
取消后将不再执行该计划，确定取消吗？|This plan will stop running. Cancel it?
已取消|Cancelled
删除计划|Delete plan
删除后不可恢复，确定删除吗？|This cannot be undone. Delete it?
已删除|Deleted
已触发执行|Run requested
操作失败|Operation failed
缺少文章 ID|Missing article ID
文章加载失败|Unable to load article
DinQorAI 博客|DinQorAI Blog
文章详情|Article details
· 阅读|· Views
分享|Share
草稿|Draft
已发布|Published
回收站|Trash
已转为草稿|Moved to drafts
已移入回收站|Moved to trash
永久删除|Delete permanently
删除文章|Delete article
永久删除后不可恢复，确定继续吗？|Permanently delete this article? This cannot be undone.
文章将移入回收站，可随时恢复|Move this article to trash? You can restore it later.
已永久删除|Permanently deleted
编辑|Edit
查看文章|View article
转为草稿|Move to drafts
发布|Publish
恢复到草稿|Restore as draft
移入回收站|Move to trash
我的博客|My articles
写文章|Write article
搜索我的文章|Search my articles
正在加载...|Loading data…
暂无文章|No articles yet
去写一篇新文章吧|Write your first article
去发文|Start writing
(无标题)|(Untitled)
未知|Unknown
文章操作|Article actions
阅读|Views
内容计划|Publishing plans
浏览博客|Browse articles
个人中心|My profile
新建对话|New conversation
搜索对话|Search conversations
新对话|New chat
执行中...|Running…
昨天|Yesterday
用户|User
计划加载失败|Unable to load plan
请输入计划主题|Enter a plan topic
请输入正确的触发时间|Enter a valid scheduled time
计划已更新|Plan updated
计划已创建|Plan created
创建失败|Unable to create plan
请输入主题|Enter a topic
天数需在 1-30 之间|Choose between 1 and 30 days
生成失败|Generation failed
编辑计划|Edit plan
自定义创建|Custom plan
AI 生成|Generate with AI
计划主题|Plan topic
主题方向|Topic
例如：Java 并发编程系列|For example: Java concurrency series
触发时间（HH:mm，多个用逗号分隔）|Scheduled times (HH:mm, comma separated)
选择|Choose
主题队列（每行一个，留空则由主题自动生成）|Topic queue (one per line; leave blank to generate)
分布式锁的三种实现\n缓存与数据库一致性\n限流算法实战|Three approaches to distributed locks\nCache and database consistency\nRate limiting in practice
天数（1-30）|Days (1–30)
每天发布时间|Daily publishing time
目标读者（可选）|Audience (optional)
例如：3-5 年经验的 Java 开发者|For example: Java developers with 3–5 years of experience
写作语气（可选）|Tone (optional)
例如：专业、轻松|For example: professional and approachable
同步设置|Cross-posting
发布后同步到 CSDN|Cross-post to CSDN
发布后同步到掘金|Cross-post to Juejin
时区|Time zone
保存修改|Save changes
创建计划|Create plan
AI 生成计划|Generate plans with AI
AI 将从明天起按主题自动生成每日计划（一次性计划）|AI creates daily, one-time plans starting tomorrow
已生成的计划|Generated plans
完成|Done
手动|Manual
定时|Scheduled
知道了|Got it
链接已复制|Link copied
计划详情|Plan details
计划不存在|Plan not found
管理|Manage
同步 CSDN|Cross-post to CSDN
同步掘金|Cross-post to Juejin
触发时间|Scheduled time
主题队列|Topic queue
由主题自动生成|Generated from the topic
目标读者|Audience
写作语气|Tone
创建时间|Created
执行记录（|Runs (
暂无执行记录，触发后可见|No runs yet. Start a plan to see its history.
手动触发|Manual run
定时触发|Scheduled run
计划时间：|Scheduled: 
完成：|Completed: 
｜ 掘金：| | Juejin: 
审核说明|Review notes
复制 CSDN 链接|Copy CSDN link
复制掘金链接|Copy Juejin link
详情|Details
积分明细加载失败|Unable to load points history
积分信息加载失败|Unable to load points overview
积分明细|Points history
可用积分|Available points
消费流水|Transactions
暂无积分流水|No transactions yet
积分变动|Points change
已恢复本地草稿|Local draft restored
文章还有未保存的修改，确定离开吗？|You have unsaved changes. Leave this article?
请输入标题|Enter a title
正文不能为空|Enter article content
请选择分类|Choose a category
发布成功|Published successfully
草稿已保存|Draft saved
发布结果暂未确认，请稍后在我的博客中查看|Publication is not confirmed yet. Check My articles shortly.
保存失败|Unable to save
离开编辑|Leave editor
修改尚未保存，确定离开吗？|Your changes are not saved. Leave anyway?
本地草稿已自动保存，确定离开吗？|Your draft is saved locally. Leave the editor?
离开|Leave
编辑文章|Edit article
发布文章|Publish article
已自动保存|Saved automatically
未保存|Not saved
预览|Preview
标题 *|Title *
请输入文章标题|Enter the article title
分类 *|Category *
暂无分类|No categories
标签（逗号分隔）|Tags (comma separated)
JavaScript, 前端|JavaScript, frontend
摘要（可选）|Summary (optional)
一句话概括文章内容|Summarize the article in one sentence
正文（Markdown）*|Content (Markdown) *
# 标题\n\n正文内容，支持 Markdown 语法...|# Title\n\nWrite your content in Markdown…
未命名文章|Untitled article
还没有正文内容|No content yet
切回编辑模式开始写作|Switch to Edit to start writing
存草稿|Save draft
更新发布|Update published article
微信登录失败，请重试|WeChat sign-in failed. Try again.
请先完成微信账号绑定|Link your WeChat account first
待执行|Pending
运行中|Running
已完成|Completed
失败|Failed
生成中|Generating
审核中|Reviewing
发布中|Publishing
成功|Succeeded
审核拒绝|Review rejected
对话|Chat
我的|Me`
const entries = [], mapping = new Map(), used = new Map()
for (const row of rows.split('\n')) {
  const split = row.indexOf('|'); if(split < 0) continue
  const zh = row.slice(0, split).replaceAll('\\n', '\n'), en = row.slice(split + 1).replaceAll('\\n', '\n')
  let key = en.replace(/[^a-zA-Z0-9 ]/g, ' ').trim().split(/\s+/).slice(0, 7).map((word,index)=> index ? word[0].toUpperCase()+word.slice(1).toLowerCase() : word.toLowerCase()).join('')
  if (used.has(key) && used.get(key) !== zh) key += 'Label'
  if(used.has(key)) key += 'Text'
  used.set(key,zh); mapping.set(zh,key); entries.push([key,zh,en])
}
const preferences = {
  workspaceGroup: ['我的工作台', 'Workspace'], membershipHint: ['查看会员权益与订阅方案', 'Explore your plan and membership benefits'],
  settingsIntro: ['管理账户、语言与使用偏好', 'Your account, language and preferences'], languageGroup: ['语言与回复', 'Language & replies'],
  interfaceLanguage: ['界面语言', 'App language'], replyLanguage: ['Agent 回复语言', 'Agent reply language'], replyAuto: ['自动', 'Auto'],
  replyHint: ['自动：跟随当前提问语言；短句参考上下文，无明确语言时使用界面语言。明确指定语言的请求始终优先。', 'Auto follows your question and conversation context, using the app language when unclear. Explicit language requests always take priority.'],
  supportGroup: ['帮助与服务', 'Help & support'], signOut: ['退出登录', 'Sign out'], signOutHint: ['确定退出当前账号吗？', 'Sign out of this account?'],
  consumedToday: ['今日已用 {{points}}', 'Used today: {{points}}'], scheduledCount: ['执行记录（{{count}}）', 'Runs ({{count}})'],
}
for (const locale of ['zh','en','fr','ja','ru','vi']) {
  const file = path.join('src/i18n/locales',locale+'.ts'), source=fs.readFileSync(file,'utf8'), eol=source.includes('\r\n')?'\r\n':'\n'
  const block = '  preferences: '+JSON.stringify(Object.fromEntries(Object.entries(preferences).map(([key,values])=>[key,values[locale==='zh'?0:1]])),null,2)+',\n  ui: '+JSON.stringify(Object.fromEntries(entries.map(([key,zh,en])=>[key,locale==='zh'?zh:en])),null,2)+',\n'
  fs.writeFileSync(file,source.replace(/(export default \{\r?\n)/,'$1'+block.replaceAll('\n',eol)))
}
let changed = []
function walk(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const file=path.join(dir,entry.name)
    if(entry.isDirectory()){if(!['i18n','test','assets'].includes(entry.name))walk(file); continue}
    if(!/\.tsx?$/.test(file)||file.includes('.test.'))continue
    let source=fs.readFileSync(file,'utf8'); const parsed=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true), edits=[]
    const inFunction=node=>{for(let p=node.parent;p;p=p.parent)if(ts.isFunctionLike(p))return true;return false}
    function visit(node) {
      const zh=(ts.isStringLiteral(node)||ts.isJsxText(node))?node.text.trim():''
      if(mapping.has(zh)) {
        const call=`t('ui.${mapping.get(zh)}')`
        if(ts.isJsxText(node)) edits.push([node.getStart(parsed),node.end,`{${call}}`])
        else if(ts.isJsxAttribute(node.parent)) edits.push([node.getStart(parsed),node.end,`{${call}}`])
        else if(!inFunction(node)&&ts.isPropertyAssignment(node.parent)&&node.parent.initializer===node) {
          const property=node.parent; edits.push([property.getStart(parsed),property.end,`get ${property.name.getText(parsed)}() { return ${call} }`])
        } else edits.push([node.getStart(parsed),node.end,call])
      }
      ts.forEachChild(node,visit)
    }
    visit(parsed)
    if(edits.length) {
      for(const [start,end,text] of edits.sort((a,b)=>b[0]-a[0]))source=source.slice(0,start)+text+source.slice(end)
      if(!/import\s*\{[^}]*\bt\b[^}]*\}\s*from ['"]@\/i18n['"]/.test(source)) source="import { t } from '@/i18n'\n"+source
      if(file.endsWith('ChatContent.tsx')) source=source.replace('const QUICK_PROMPTS = [','const QUICK_PROMPTS = () => [').replace('QUICK_PROMPTS.map','QUICK_PROMPTS().map')
      fs.writeFileSync(file,source); changed.push(file)
    }
  }
}
walk('src')
console.log('Localized', entries.length,'strings in',changed.length,'files')
fs.writeFileSync('artifacts/i18n-migration-files.json',JSON.stringify(changed,null,2))
