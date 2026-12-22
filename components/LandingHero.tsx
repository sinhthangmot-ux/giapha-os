'use client'

import { m, Variants } from 'framer-motion'
import { ArrowRight, Network, ShieldCheck, Sparkles, Users } from 'lucide-react'
import Link from 'next/link'

import Dinh from '@/components/Dinh'
import SiteName from '@/components/SiteName'
import { useI18n } from '@/lib/i18n/useI18n'

const fadeIn: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }
  }
}

const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15, delayChildren: 0.1 }
  }
}

interface LandingHeroProps {
  siteName: string
  sitePlace?: string
}

export default function LandingHero({ siteName, sitePlace }: LandingHeroProps) {
  const { t } = useI18n()
  const features = [
    {
      icon: <Users className='size-6 text-leaf' />,
      title: t('featureMembers'),
      desc: t('featureMembersDescription')
    },
    {
      icon: <Network className='size-6 text-leaf' />,
      title: t('featureTree'),
      desc: t('featureTreeDescription')
    },
    {
      icon: <ShieldCheck className='size-6 text-leaf' />,
      title: t('featureSecurity'),
      desc: t('featureSecurityDescription')
    }
  ]

  return (
    <m.div
      className='relative z-10 w-full max-w-5xl space-y-5 text-center'
      initial='hidden'
      animate='visible'
      variants={staggerContainer}>
      <m.div
        className='flex flex-col items-center space-y-2 sm:space-y-3'
        variants={fadeIn}>
        <m.div
          whileHover={{ scale: 1.05 }}
          className='group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full border border-amber-200/50 bg-white/60 px-4 py-2 text-sm font-medium text-amber-800'>
          <Sparkles className='size-4 text-leaf' />
          {t('landingBadge')}
          <div className='absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/50 to-transparent transition-transform duration-1000 ease-in-out group-hover:translate-x-full'></div>
        </m.div>

        <Dinh className='-mb-1 w-full max-w-xs text-lacquer sm:max-w-sm' />

        <h1 className='max-w-4xl font-serif text-3xl leading-[1.1] font-semibold text-amber-800 sm:text-5xl md:text-6xl'>
          <span className='block'>
            <SiteName name={siteName} place={sitePlace} />
          </span>
        </h1>
        <div className='divider-sen w-48' aria-hidden='true'>
          <span className='size-2 rotate-45 bg-leaf' />
        </div>

        <p className='mx-auto max-w-2xl text-sm leading-relaxed font-light text-stone-600'>
          {t('landingDescription')}
        </p>
      </m.div>

      <m.div
        className='relative flex w-full flex-col items-center justify-center gap-4 px-4 pt-1 sm:flex-row sm:px-0'
        variants={fadeIn}>
        <div className='absolute top-1/2 left-1/2 z-0 hidden h-16 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/30 blur-2xl sm:block'></div>
        <Link
          href='/login'
          className='group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-lacquer px-5 py-4 text-sm font-medium text-white shadow-soft transition duration-300 hover:-translate-y-1 hover:bg-amber-700 active:translate-y-0 sm:w-auto sm:px-6 sm:py-5'>
          <span className='relative z-10 flex items-center gap-3'>
            {t('landingCta')}
            <ArrowRight className='size-5 transition-transform group-hover:translate-x-1.5' />
          </span>
        </Link>
      </m.div>

      <m.div
        className='relative mt-8 grid grid-cols-1 gap-4 border-t border-stone-200/50 text-left sm:gap-5 md:grid-cols-3'
        variants={staggerContainer}>
        {features.map((feature) => (
          <m.div
            key={feature.title}
            variants={fadeIn}
            whileHover={{ y: -5 }}
            className='card-feature group relative flex flex-col items-start overflow-hidden'>
            <div className='absolute top-0 right-0 h-32 w-32 rounded-bl-[100px] bg-linear-to-br from-mint to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100'></div>
            <div className='relative z-10 mb-4 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-stone-100 transition duration-300 group-hover:scale-110 group-hover:shadow-md'>
              {feature.icon}
            </div>
            <h2 className='relative z-10 mb-3 font-serif text-xl font-semibold text-stone-800 transition-colors group-hover:text-amber-900 sm:text-2xl'>
              {feature.title}
            </h2>
            <p className='relative z-10 text-sm leading-relaxed text-stone-600'>
              {feature.desc}
            </p>
          </m.div>
        ))}
      </m.div>
    </m.div>
  )
}
