import { Image } from '@tarojs/components'
import { fileIconType } from './fileIconType'
import pdf from '@/assets/file-icons/pdf.png'
import xls from '@/assets/file-icons/xls.png'
import audio from '@/assets/file-icons/audio.png'
import txt from '@/assets/file-icons/txt.png'
import img from '@/assets/file-icons/img.png'
import zip from '@/assets/file-icons/zip.png'
import code from '@/assets/file-icons/code.png'
import ppt from '@/assets/file-icons/ppt.png'
import md from '@/assets/file-icons/md.png'
import doc from '@/assets/file-icons/doc.png'
const icons: Record<string, string> = { pdf, xls, audio, txt, img, zip, code, ppt, md, doc }

export function FileArtifactIcon({
  filename,
  format,
  size = 56,
}: {
  filename?: string
  format?: string
  size?: number
}) {
  return (
    <Image
      src={icons[fileIconType(filename, format)]}
      mode="aspectFit"
      style={{ width: `${size}px`, height: `${size}px`, flexShrink: 0 }}
    />
  )
}
