import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import CourseScreenTemplate from '../../src/components/CourseScreenTemplate';

export default function DynamicCourse() {
  const { domain, title } = useLocalSearchParams<{ domain: string, title: string }>();
  const safeDomain = typeof domain === 'string' ? domain : 'courses';
  const safeTitle = typeof title === 'string' ? title : 'Courses';

  return <CourseScreenTemplate domain={safeDomain} title={safeTitle} />;
}