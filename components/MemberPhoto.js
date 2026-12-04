// A member's photo as a rounded rectangle (owner, 2026-12-04, after the
// Tandem app), or their first letter when there is none. size: Tailwind
// width, height, text size and corner classes.
export default function MemberPhoto({ user, size = 'w-24 h-24 sm:w-28 sm:h-28 text-3xl rounded-2xl' }) {
  return (
    <span className={`${size} border-2 border-navy bg-brand-yellow/30 overflow-hidden flex items-center justify-center font-display font-extrabold text-navy shrink-0`}>
      {user?.photo_url ? <img src={user.photo_url} alt="" className="w-full h-full object-cover"/> : (user?.first_name || '?')[0]}
    </span>
  )
}
