import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import ChatScreenTemplate from '../../src/components/ChatScreenTemplate';

export default function DynamicChat() {
  const { domain, title } = useLocalSearchParams<{ domain: string, title: string }>();
  // Fallback for types
  const safeDomain = typeof domain === 'string' ? domain : 'general';
  const safeTitle = typeof title === 'string' ? title : 'Chat';

  return <ChatScreenTemplate domain={safeDomain} title={safeTitle} />;
}