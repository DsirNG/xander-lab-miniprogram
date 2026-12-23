const mainPages = ['pages/main/index', 'pages/login/index', 'pages/legal/index']

const sharedSecondaryRoots = [
  'pages/scan-login',
  'pages/scan-payment',
  'pages/blog-detail',
  // 暂不启用小程序内容计划与文章发布/管理功能
  // 'pages/plans',
  // 'pages/plan-detail',
  // 'pages/plan-create',
  // 'pages/publish',
  // 'pages/blog-manage',
  'pages/points',
  'pages/orders',
  'pages/subscription',
  'pages/notifications',
  'pages/account-settings',
  'pages/account-profile',
  'pages/account-profile-edit',
  'pages/security-center',
  'pages/security-edit',
  'pages/help',
  'pages/account-delete',
  // 暂不启用背诵功能（避免触发微信 Record 录音隐私接口检测）
  // 'pages/recitation',
  // 'pages/recitation-practice',
  // 'pages/recitation-report',
  // 'pages/recitation-history',
]

const nonWeappSecondaryRoots = ['pages/artifact-preview', 'pages/presentation']

const isWeapp = process.env.TARO_ENV === 'weapp'
const secondaryRoots = isWeapp
  ? sharedSecondaryRoots
  : [...nonWeappSecondaryRoots, ...sharedSecondaryRoots]

export default defineAppConfig({
  renderer: 'webview',
  pages: isWeapp ? mainPages : [...mainPages, ...secondaryRoots.map(root => `${root}/index`)],
  ...(isWeapp
    ? {
        darkmode: true,
        themeLocation: 'theme.json',
        subPackages: secondaryRoots.map(root => ({ root, pages: ['index'] })),
      }
    : {}),
  window: {
    navigationStyle: 'custom',
    navigationBarBackgroundColor: isWeapp ? '@windowBackground' : '#ffffff',
    navigationBarTextStyle: isWeapp ? '@navigationText' : 'black',
    backgroundColor: isWeapp ? '@windowBackground' : '#ffffff',
    backgroundTextStyle: isWeapp ? '@backgroundText' : 'dark',
  },
})
