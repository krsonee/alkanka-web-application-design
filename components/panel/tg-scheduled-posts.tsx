'use client'

import { PostComposer } from '@/components/panel/tg-post-center'
import { ScheduledPosts } from '@/components/panel/tg-post-plans'
import type { PostCenterData } from '@/lib/tg-posts-shared'

/** Joins the two files here so the scheduled list can open the post form under a card without a circular import. */
export function ScheduledPostsPanel({ data }: { data: PostCenterData }) {
  return <ScheduledPosts data={data} Editor={PostComposer} />
}
