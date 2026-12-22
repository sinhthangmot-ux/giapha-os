import { splitSiteName } from '@/lib/siteSettings'

// The clan name large, the place on a second line, small and not bold. With
// no `place` the name is split on "Làng ..." (config default); other names
// show as they are.
export default function SiteName({
  name,
  place
}: {
  name: string
  place?: string
}) {
  const split = place === undefined ? splitSiteName(name) : { name, place }
  if (!split.place) return <>{split.name}</>
  return (
    <>
      {split.name}
      <span className='block text-[0.45em] leading-tight font-normal'>
        {split.place}
      </span>
    </>
  )
}
