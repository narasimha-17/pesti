import { ChatPanel } from '../components/AiChat'
import Icon from '../components/Icon'

export default function AskAI() {
  return (
    <div className="container ai-page">
      <div className="ai-page-head">
        <span className="ai-badge"><Icon name="sparkle" size={14} /> AI assistant</span>
        <h1>Ask KrishMitra AI</h1>
        <p>Describe your crop problem, ask which product or plant suits your field, or plan a season. It answers in your language and suggests real products from our store.</p>
      </div>
      <ChatPanel full />
    </div>
  )
}
