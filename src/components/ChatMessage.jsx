// FILE: src/components/ChatMessage.jsx
'use client'

export default function ChatMessage({ message }) {
  const isUser = message.role === 'user'
  
  // Simple markdown-like formatting
  const formatContent = (text) => {
    if (!text) return ''
    
    return text
      // Bold: **text**
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      // Strikethrough: ~~text~~
      .replace(/~~(.*?)~~/g, '<del class="text-gray-400">$1</del>')
      // Line breaks
      .replace(/\n/g, '<br/>')
  }

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-green-600 text-white rounded-br-md'
            : 'bg-white border border-gray-200 text-gray-800 rounded-bl-md shadow-sm'
        }`}
      >
        {!isUser && (
          <div className="flex items-center gap-2 mb-1 pb-1 border-b border-gray-100">
            <span className="text-lg">🤖</span>
            <span className="text-xs text-gray-500 font-medium">Shop Assistant</span>
          </div>
        )}
        
        <div 
          className={`text-sm sm:text-base leading-relaxed ${isUser ? '' : 'prose-sm'}`}
          dangerouslySetInnerHTML={{ __html: formatContent(message.content) }}
        />
        
        {message.timestamp && (
          <div className={`text-xs mt-2 ${isUser ? 'text-green-200' : 'text-gray-400'}`}>
            {new Date(message.timestamp).toLocaleTimeString([], { 
              hour: '2-digit', 
              minute: '2-digit' 
            })}
          </div>
        )}
      </div>
    </div>
  )
}