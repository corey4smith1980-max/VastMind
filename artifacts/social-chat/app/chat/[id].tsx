import React, { useEffect, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, Image, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useGetChatMessages, getGetChatMessagesQueryKey, Message as ApiMessage, type MediaAttachment } from '@workspace/api-client-react';
import { MobileMediaPicker, MobileMediaPreview, MobileVoiceRecorder } from '@/components/Media';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, StorageNotice } from '@/components/common';
import { useColors } from '@/hooks/useColors';
import { useAppStore } from '@/state/AppStore';
import { Message } from '@/types';
import { useMobileRealtime } from '@/state/Realtime';
import { AnimatedVastMindEmoji, VastMindEmojiPicker } from '@/components/VastMindEmojiPicker';
import { findVastMindEmoji } from '@/components/vastmind-emoji-data';
import { PremiumStar } from '@/components/PremiumStar';

type RenderMessage = Message & { read: boolean; media?:MediaAttachment; type?:ApiMessage['type'] };

export default function ChatDetailScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status: liveStatus, typing, joinChat, sendTyping } = useMobileRealtime();
  const lastTyping = useRef(0);
  const { state, profile, sendMessage, markConversationRead } = useAppStore();
  const [before, setBefore] = useState<string | undefined>();
  const [older, setOlder] = useState<ApiMessage[]>([]);
  const history = useGetChatMessages(id, { before, limit: 50 }, { query: { queryKey: getGetChatMessagesQueryKey(id, { before, limit: 50 }), refetchInterval: before ? false : 4000 } });
  const latest = useGetChatMessages(id, { limit: 50 }, { query: { queryKey: getGetChatMessagesQueryKey(id, { limit: 50 }), refetchInterval: 4000 } });
  const conversation = state.conversations.find((item) => item.id === id);
  const [draft, setDraft] = useState('');
  const [attachment,setAttachment]=useState<MediaAttachment>();
  const [sending, setSending] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [hello] = useState(() => ["1f44b", "1f64f", "1f389", "1f973"][Math.floor(Math.random() * 4)]);
  const typers = typing[id] ?? [];
  useEffect(() => joinChat(id), [id, joinChat]);
  useEffect(() => {
    if (!draft) return;
    const timeout = setTimeout(() => sendTyping(id, false), 2500);
    return () => clearTimeout(timeout);
  }, [draft, id, sendTyping]);
  useEffect(() => () => sendTyping(id, false), [id, sendTyping]);
  function changeDraft(value: string) {
    setDraft(value);
    if (!value || Date.now() - lastTyping.current > 1500) {
      sendTyping(id, !!value); lastTyping.current = Date.now();
    }
  }

  useEffect(() => {
    if (conversation) markConversationRead(conversation.id);
  }, [conversation?.id, latest.data?.items[0]?.id, latest.data?.items.length]);

  useEffect(() => {
    if (before && history.data) {
      setOlder(current => [...new Map([...current, ...history.data.items].map(m => [m.id, m])).values()]);
    }
  }, [history.data, before]);

  if (!conversation) {
    return <View style={[styles.missing, { backgroundColor: colors.background }]}><Text style={[styles.missingTitle, { color: colors.forest }]}>Conversation not found</Text><Pressable onPress={() => router.back()}><Text style={[styles.backText, { color: colors.forest }]}>Go back</Text></Pressable></View>;
  }

  const send = async () => {
    if ((!draft.trim()&&!attachment) || sending) return;
    setSending(true);
    const sent = await sendMessage(conversation.id, draft.trim()||attachment?.name||"Media",attachment?.id);
    if (sent) { setDraft('');setAttachment(undefined); sendTyping(id, false); }
    setSending(false);
  };
  const sendSticker = async (token: string) => {
    if (sending) return;
    setSending(true);
    const sent = await sendMessage(conversation.id, token, undefined, 'sticker');
    if (sent) setEmojiPickerOpen(false);
    setSending(false);
  };
  const messages: RenderMessage[] = [...new Map([...older, ...(latest.data?.items ?? [])].map(m => [m.id, m])).values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(m => ({ id: m.id, text: m.content, media:m.media, type:m.type, mine: m.senderId === profile?.id, time: new Date(m.createdAt).toLocaleString(), read: m.readBy.some(reader => reader !== profile?.id) }));

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: colors.background }]} behavior="padding" keyboardVerticalOffset={0}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border, paddingTop: Platform.OS === 'web' ? 67 : insets.top + 8 }]}>
        <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.headerButton}><Feather name="arrow-left" size={21} color={colors.forest} /></Pressable>
        <Avatar initials={conversation.initials} size={40} tone={conversation.category === 'customer' ? 'lime' : conversation.category === 'group' ? 'gold' : 'coral'} online={conversation.online} />
        <View style={styles.headerText}><View style={styles.nameRow}><Text style={[styles.name, { color: colors.forest }]}>{conversation.name}</Text>{conversation.premium ? <PremiumStar /> : null}{conversation.verified ? <Feather name="check-circle" size={14} color={colors.blue} /> : null}</View><Text style={[styles.status, { color: colors.mutedForeground }]}>{conversation.category === 'group' ? 'Group conversation' : conversation.online ? 'Active now' : 'Tap for contact info'}</Text></View>
      </View>
      <StorageNotice />
      <Pressable onPress={() => { void latest.refetch(); void history.refetch(); }}><Text style={{ color: latest.error || history.error ? colors.destructive : colors.mutedForeground, padding: 10 }}>{latest.error || history.error ? 'Connection failed — tap to retry' : typers.length ? `${typers.map(p => p.name.split(' ')[0]).join(', ')} typing…` : liveStatus === 'live' ? 'Live · messages update instantly' : 'Reconnecting · checking every 4 seconds'}</Text></Pressable>
      <FlatList<RenderMessage>
        data={messages}
        inverted
        keyExtractor={(message) => message.id}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.messageList}
        renderItem={({ item }) => {
          const sticker = item.type === 'sticker' ? findVastMindEmoji(item.text) : undefined;
          return (
          <View style={[styles.messageRow, item.mine ? styles.mineRow : styles.theirRow]}>
            <View style={[styles.bubble, item.type === 'sticker' ? styles.stickerBubble : item.mine ? { backgroundColor: colors.forest } : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
              {item.media?<MobileMediaPreview media={item.media}/>:null}
              {sticker ? <AnimatedVastMindEmoji source={sticker.source} token={sticker.token} label={sticker.label} size={92} /> :
                <Text style={[styles.messageText, { color: item.mine ? colors.primaryForeground : colors.foreground }]}>{item.text}</Text>}
              <View style={styles.messageTimeRow}><Text style={[styles.messageTime, { color: item.type === 'sticker' ? colors.mutedForeground : item.mine ? colors.primaryForeground : colors.mutedForeground }]}>{item.time}</Text>{item.mine ? <Feather accessibilityLabel={item.read ? 'Read by another member' : 'Sent'} name={item.read ? 'check-circle' : 'check'} size={12} color={colors.lime} /> : null}</View>
            </View>
          </View>
          );
        }}
        ListFooterComponent={history.data?.nextBefore ? <Pressable onPress={() => setBefore(history.data?.nextBefore ?? undefined)}><Text style={{ color: colors.primary, padding: 16 }}>Load earlier messages</Text></Pressable> : null}
        ListEmptyComponent={<Pressable accessibilityLabel="Say hello" onPress={() => { void sendSticker(`noto:${hello}`); }} style={{ alignItems: "center", padding: 32 }}>
          <Image source={{ uri: `https://fonts.gstatic.com/s/e/notoemoji/latest/${hello}/512.webp` }} style={{ width: 112, height: 112 }} />
          <Text style={{ color: colors.foreground, fontWeight: "700", fontSize: 20, marginTop: 8 }}>No messages here yet…</Text>
          <Text style={{ color: colors.mutedForeground, marginTop: 4 }}>Say hello!</Text>
        </Pressable>}
      />
      <View style={[styles.composerWrap, { backgroundColor: colors.background, paddingBottom: Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 10) }]}>
        <VastMindEmojiPicker premium={profile?.premium === true} visible={emojiPickerOpen} onClose={() => setEmojiPickerOpen(false)} onSelect={(token) => { void sendSticker(token); }}
          onSelectEmoji={(symbol) => { changeDraft(draft + symbol); setEmojiPickerOpen(false); }} />
        {attachment?<Pressable accessibilityLabel="Remove attachment" onPress={()=>setAttachment(undefined)}><Text style={{color:colors.foreground,padding:8}}>{attachment.name} · Remove</Text></Pressable>:null}
        <View style={[styles.composer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open VastMind emoji pack" onPress={() => { Keyboard.dismiss(); setEmojiPickerOpen(value => !value); }} disabled={sending} style={styles.emojiButton}>
            <Feather name="smile" size={19} color={colors.forest} />
          </Pressable>
          <MobileMediaPicker purpose="chat" chatId={id} onChange={setAttachment} disabled={sending}/>
          <MobileVoiceRecorder chatId={id} onChange={setAttachment} disabled={sending}/>
          <TextInput accessibilityLabel="Write a message" testID="message-input" placeholder="Write a message…" placeholderTextColor={colors.mutedForeground} value={draft} onChangeText={changeDraft} onSubmitEditing={send} returnKeyType="send" maxLength={4000} style={[styles.input, { color: colors.foreground }]} />
          <Pressable accessibilityLabel={sending ? 'Sending message' : 'Send message'} testID="send-message" onPress={send} disabled={sending || (!draft.trim()&&!attachment)} style={[styles.sendButton, { backgroundColor: draft.trim()||attachment ? colors.lime : colors.secondary }]}><Feather name={sending ? 'clock' : 'arrow-up'} size={18} color={draft.trim()||attachment ? colors.forest : colors.mutedForeground} /></Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { minHeight: 68, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 9 },
  headerButton: { minWidth: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { fontSize: 14, fontWeight: '700' },
  status: { fontSize: 10 },
  messageList: { paddingHorizontal: 15, paddingVertical: 16, flexGrow: 1, justifyContent: 'flex-end' },
  messageRow: { width: '100%', marginVertical: 4, flexDirection: 'row' },
  mineRow: { justifyContent: 'flex-end' },
  theirRow: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '83%', paddingHorizontal: 13, paddingTop: 10, paddingBottom: 7, borderRadius: 17 },
  stickerBubble: { maxWidth: '83%', paddingHorizontal: 2, paddingTop: 2, paddingBottom: 5, borderRadius: 10 },
  stickerImage: { width: 92, height: 92 },
  messageText: { fontSize: 14, lineHeight: 20 },
  messageTimeRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4, marginTop: 3 },
  messageTime: { fontSize: 9 },
  listEnd: { alignItems: 'center', paddingVertical: 12 },
  datePill: { overflow: 'hidden', borderRadius: 12, paddingVertical: 5, paddingHorizontal: 10, fontSize: 10, fontWeight: '600' },
  composerWrap: { paddingHorizontal: 12, paddingTop: 8 },
  quickActions: { flexDirection: 'row', gap: 7, marginBottom: 8 },
  quickChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6 },
  quickChipText: { fontSize: 10, fontWeight: '600' },
  composer: { minHeight: 49, borderWidth: 1, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 7 },
  emojiButton: { width: 31, height: 36, alignItems: 'center', justifyContent: 'center' },
  attach: { width: 31, height: 36, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 42, fontSize: 14, paddingVertical: 8 },
  sendButton: { width: 35, height: 35, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  missingTitle: { fontSize: 18, fontWeight: '700' },
  backText: { fontSize: 14, fontWeight: '600' },
});
