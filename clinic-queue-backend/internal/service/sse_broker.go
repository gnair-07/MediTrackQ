package service

import (
"encoding/json"
"sync"
)

type SSEBroker struct {
mu      sync.RWMutex
clients map[string]map[chan []byte]struct{}
}

func NewSSEBroker() *SSEBroker {
return &SSEBroker{
clients: make(map[string]map[chan []byte]struct{}),
}
}

func (b *SSEBroker) Subscribe(clinicSlug string) chan []byte {
ch := make(chan []byte, 16)
b.mu.Lock()
defer b.mu.Unlock()
if b.clients[clinicSlug] == nil {
b.clients[clinicSlug] = make(map[chan []byte]struct{})
}
b.clients[clinicSlug][ch] = struct{}{}
return ch
}

func (b *SSEBroker) Unsubscribe(clinicSlug string, ch chan []byte) {
b.mu.Lock()
defer b.mu.Unlock()
if subs, ok := b.clients[clinicSlug]; ok {
delete(subs, ch)
close(ch)
if len(subs) == 0 {
delete(b.clients, clinicSlug)
}
}
}

func (b *SSEBroker) Broadcast(clinicSlug string, eventType string, payload any) {
msg, err := json.Marshal(map[string]any{
"event": eventType,
"data":  payload,
})
if err != nil {
return
}

b.mu.RLock()
defer b.mu.RUnlock()
for ch := range b.clients[clinicSlug] {
select {
case ch <- msg:
default:
}
}
}
