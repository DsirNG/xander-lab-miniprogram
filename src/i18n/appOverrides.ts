/**
 * App (H5 / Capacitor) wording overrides for strings that refer to WeChat Mini Program
 * in the shared miniapp locale bundles. Only consulted when process.env.TARO_ENV === 'h5'.
 */
export const appOverrides: Record<'zh' | 'en', Record<string, string>> = {
  zh: {
    'agentCards.svgAnimatedHint':
      '当前预览为静态画面；可点底部「转发文件」或用系统浏览器查看完整动效。',
    'agentCards.htmlStaticHint':
      '以下为静态内容预览；可点底部「转发文件」用系统浏览器打开完整交互。',
    'agentCards.locationUnavailable':
      '当前应用暂未获取定位权限，请拒绝后直接输入所在城市',
    'login.termsBody':
      '适用范围\n本协议适用于使用 DinQor App 的用户。平台提供 AI 对话、文件管理、图片浏览、博客创作和账号管理等功能。\n\n账号与使用规则\n请保护账号和登录凭证，依法使用平台。请确保你有权上传或发布相关内容，不要上传他人的敏感信息，也不要利用平台侵害他人权益、发布违法内容或干扰服务。\n\n用户内容与服务结果\n你保留对自己上传和发布内容依法享有权利。平台为提供你所选择的功能处理相关内容。平台展示的信息和结果仅供参考，使用前请自行核实；涉及医疗、法律或财务等重要决定时，请咨询专业人士。\n\n服务与反馈\n付费服务以购买页面展示的项目和确认信息为准。如需处理账号、内容、订单或协议相关问题，可通过 DinQor 平台公布的反馈渠道提出。平台调整协议时会在适用页面展示更新内容。',
    'login.privacyBody':
      '适用范围\n本政策说明 DinQor App 在提供服务时如何处理个人信息。\n\n处理的信息和用途\n账号功能使用手机号验证码或邮箱密码以及账号资料完成认证与维护。你使用对话、上传、图片、计划或博客功能时，平台处理你提交的内容和相关结果，以完成请求、展示记录或按你的操作发布内容。使用订阅时，平台处理提供权益所需的订单和支付状态。\n\n权限和信息提供\n相机拍照、相册选择、文件上传和定位等功能按需调用相应能力。你可以在设备系统设置中管理应用权限。你主动公开发布的博客可被其他人查看。\n\n存储与安全\n平台根据服务所需的期限及适用义务保存相关信息，并采取访问控制等措施保护账号和内容。请避免提交与当前功能无关的个人敏感信息。\n\n你的选择\n你可在账号设置中查看或修改支持的资料、退出登录，也可通过 DinQor 平台公布的反馈渠道提出查询、更正、删除、注销或隐私问题。退出登录不会自动删除已存储的信息。',
    'login.privacyUnavailable': '请在 App 内查看隐私政策',
    'subscription.wechatOnly': 'App 端支付通道升级中，当前请前往 DinQor 微信小程序或网页端购买',
    'subscription.notice': '付款后以服务端订单状态为准；已购买的会员与积分在 App、网页端与小程序同步生效。',
    'recitation.permissionBlockedHint': '麦克风权限已被拒绝，请前往系统设置 → 应用权限中重新允许。',
    'recitation.wechatOnly': '当前设备暂不支持该录音方式',
    'help.feedbackFallback': '请通过 DinQor 官网或客服渠道提交反馈',
    'help.q3Body':
      '可在「我的 → 订单与退款」中查看订单状态。符合条件的订单支持在支付后 7 天内按剩余积分比例申请退款，退款金额将原路退回。',
    'accountDelete.submitFeedback': '提交注销申请',
    'accountDelete.feedbackHint':
      '请先复制上方账号标识，再通过 DinQor 官网或客服渠道提交注销申请，方便我们快速核验处理。',
    'update.failedToast': '新版本下载失败，请稍后重启应用重试',
  },
  en: {
    'agentCards.svgAnimatedHint':
      'Static preview shown here. Use Share file or open in your browser for full animation.',
    'agentCards.htmlStaticHint':
      'Static preview shown here. Use Share file to open the interactive page in your browser.',
    'agentCards.locationUnavailable':
      'Location permission is currently unavailable in this app. Decline and enter your city instead.',
    'login.termsBody':
      'Scope\nThese terms apply to users of the DinQor App. The platform provides AI chat, file management, image browsing, blog publishing, and account management features.\n\nAccount & Usage Rules\nProtect your account and credentials and use the platform lawfully. Ensure you have the right to upload or publish content and do not upload sensitive third-party data or disrupt the service.\n\nUser Content & Output\nYou retain lawful rights to the content you upload and publish. Platform outputs are for reference only; please verify important medical, legal, or financial decisions with professionals.\n\nServices & Feedback\nPaid services follow the items and terms shown on the purchase page. For account, content, order, or policy inquiries, contact us through DinQor official support channels.',
    'login.privacyBody':
      'Scope\nThis policy explains how the DinQor App handles personal information when providing services.\n\nData & Purpose\nAuthentication uses your phone verification code or email/password and profile details. When using chat, uploads, images, plans, or blogs, we process your submissions to fulfill requests and display history.\n\nPermissions\nCamera, photo library, file access, and location permissions are requested only when needed and can be managed in your device settings. Publicly published blogs may be viewed by others.\n\nStorage & Security\nWe retain information as required to provide the service and apply access controls to protect your account and content.\n\nYour Choices\nYou can view or update profile details, sign out in Settings, or request data access, correction, or account deletion through DinQor official support channels.',
    'login.privacyUnavailable': 'Please view the privacy policy inside the app',
    'subscription.wechatOnly':
      'In-app checkout is being upgraded. Please complete purchase via DinQor Web or Mini Program.',
    'subscription.notice':
      'Entitlements are confirmed by server order status and sync automatically across App, Web, and Mini Program.',
    'recitation.permissionBlockedHint':
      'Microphone permission was denied. Please re-enable it in System Settings → App Permissions.',
    'recitation.wechatOnly': 'Voice recording is not supported on this device yet',
    'help.feedbackFallback': 'Please submit feedback via the DinQor website or support channels',
    'help.q3Body':
      'Check order status under Profile → Orders & Refunds. Eligible orders can be refunded proportionally within 7 days based on remaining points.',
    'accountDelete.submitFeedback': 'Submit deletion request',
    'accountDelete.feedbackHint':
      'Copy your account ID above and submit your deletion request through DinQor official support channels.',
    'update.failedToast': 'Update failed. Please restart the app and try again.',
  },
}
