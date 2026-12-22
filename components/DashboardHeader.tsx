import Image from 'next/image'
import Link from 'next/link'

import GlobalMemberSearch from '@/components/GlobalMemberSearch'
import HeaderMenu from '@/components/HeaderMenu'
import SiteName from '@/components/SiteName'
import { getSiteSettings } from '@/utils/supabase/siteSettings'

export default async function DashboardHeader() {
  const site = await getSiteSettings()
  return (
    <header className='sticky top-0 z-30 bg-surface/90 backdrop-blur-xl transition-colors duration-200 print:hidden'>
      <div className='mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-4 lg:px-5'>
        <div className='flex items-center gap-4'>
          <Link
            href='/dashboard'
            className='group flex items-center gap-2 sm:gap-3'>
            <div className='relative size-10 shrink-0 transition-colors'>
              <Image
                src='/icon.png'
                alt=''
                fill
                className='object-contain'
                sizes='40px'
              />
            </div>
            <span className='font-serif text-xl leading-tight font-semibold text-stone-800 transition-colors group-hover:text-leaf sm:text-2xl'>
              <SiteName name={site.siteName} place={site.sitePlace} />
            </span>
          </Link>
        </div>
        <div className='flex items-center gap-4'>
          <GlobalMemberSearch />
          <HeaderMenu />
        </div>
      </div>
    </header>
  )
}
