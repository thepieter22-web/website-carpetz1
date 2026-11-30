import Image from 'next/image'
import { Bookmark, Heart, MessageCircle, Send } from 'lucide-react'

export type InstagramPost = {
  name: string
  place: string
  image: string
  alt: string
  caption: string
  likes: string
  comment: { name: string; text: string }
}

/** Positie in de waaier: horizontale verschuiving (in kaartbreedtes), hoogte en draaiing. */
const FAN = [
  { x: -1.5, y: 5, r: -10 },
  { x: -0.5, y: -1, r: -3 },
  { x: 0.5, y: 0, r: 4 },
  { x: 1.5, y: 6, r: 11 },
]

/**
 * Waaier van Instagram-posts (4 kaartjes). Speelse binnenkomst; met een muis waaiert hij verder open
 * en komt het aangewezen kaartje recht naar voren. Stijlen: "Instagram-waaier" in globals.css.
 * `badge`: optioneel labeltje (bv. "voorbeeldposts") boven de waaier.
 */
export function InstagramFan({ posts, badge }: { posts: InstagramPost[]; badge?: string }) {
  return (
    <div className="relative">
      {badge && (
        <p className="mx-auto mb-2 w-fit rounded-full border border-dashed border-accent/60 px-3 py-1 text-center text-xs text-accent">
          {badge}
        </p>
      )}
      <ul className="insta-fan relative h-[330px] sm:h-[470px]">
        {posts.slice(0, FAN.length).map((post, i) => (
          <li
            key={post.name}
            className="insta-card absolute left-1/2 top-1/2 w-[140px] overflow-hidden rounded-lg bg-white text-[#262626] shadow-2xl ring-1 ring-black/5 sm:w-[230px]"
            style={
              {
                '--x': FAN[i].x,
                '--y': `${FAN[i].y}px`,
                '--r': `${FAN[i].r}deg`,
                '--i': i,
                zIndex: i === 1 || i === 2 ? 2 : 1,
              } as React.CSSProperties
            }
          >
            {/* Kop: avatar, accountnaam en plaats */}
            <div className="flex items-center gap-2 px-2.5 py-2">
              <span className="rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] p-[2px]">
                <span className="flex size-5 items-center justify-center rounded-full bg-white text-[9px] font-semibold uppercase sm:size-7 sm:text-[11px]">
                  {post.name[0]}
                </span>
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[10px] font-semibold sm:text-xs">{post.name}</span>
                <span className="block truncate text-[9px] text-[#737373] sm:text-[11px]">{post.place}</span>
              </span>
            </div>

            <div className="relative aspect-square">
              <Image src={post.image} alt={post.alt} fill sizes="(min-width: 640px) 230px, 140px" className="object-cover" />
            </div>

            {/* Acties, likes, bijschrift en één comment */}
            <div className="px-2.5 pb-2.5 pt-2">
              <div className="flex items-center gap-2.5" aria-hidden="true">
                <Heart className="size-3.5 fill-[#ff3040] text-[#ff3040] sm:size-5" />
                <MessageCircle className="size-3.5 sm:size-5" />
                <Send className="size-3.5 sm:size-5" />
                <Bookmark className="ml-auto size-3.5 sm:size-5" />
              </div>
              <p className="mt-1.5 text-[10px] font-semibold sm:text-xs">{post.likes}</p>
              <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug sm:text-xs">
                <span className="font-semibold">{post.name}</span> {post.caption}
              </p>
              <p className="mt-0.5 line-clamp-1 text-[10px] leading-snug text-[#404040] sm:text-xs">
                <span className="font-semibold">{post.comment.name}</span> {post.comment.text}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
