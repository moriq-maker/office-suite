import { createFileStore } from './store/fileStore'
import { defaultEditors } from './editors'
import { Shell } from './shell/Shell'

const store = createFileStore()

export default function App() {
  return <Shell store={store} editors={defaultEditors} />
}
