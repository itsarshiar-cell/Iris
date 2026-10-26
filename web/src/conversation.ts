// conversation.ts

// Goal: The shape of a conversation, shared by the demo screen and saved chats (Chunk 7).

import type { Turn } from './net/protocol'

export type Message = Turn & { at: number }

export type Conversation = {
    id: string          // unique, from crypto.randomUUID()
    title: string       
    created: number     
    updated: number     
    messages: Message[]
}
