import { View } from '@tarojs/components'
import { useChatKeyboard } from '@/store/chatKeyboard'

/**
 * Native keyboard events update this small spacer, never the message tree.
 * WeChat leaves the page in place, so the spacer must lift the composer by the
 * keyboard height. The APK WebView already resized itself, so only the tab bar
 * clearance has to go away.
 */
export function ChatKeyboardClearance() {
  const height = useChatKeyboard(state => state.height)
  const resized = process.env.TARO_ENV !== 'weapp'
  return (
    <View
      className="chat-composer-clearance"
      aria-hidden="true"
      style={height ? { height: resized ? '0px' : `${height}px` } : undefined}
    />
  )
}
