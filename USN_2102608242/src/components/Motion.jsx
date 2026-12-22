import { motion, useReducedMotion } from 'motion/react'

export function FadeIn({ children, className = '', delay = 0, ...props }) {
  const reduce = useReducedMotion()
  return <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.32, delay: reduce ? 0 : delay, ease: 'easeOut' }} {...props}>{children}</motion.div>
}

export function StaggerList({ children, className = '', ...props }) {
  const reduce = useReducedMotion()
  return <motion.div className={className} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.055 } } }} {...props}>{children}</motion.div>
}

export function StaggerItem({ children, className = '', ...props }) {
  const reduce = useReducedMotion()
  return <motion.div className={className} variants={{ hidden: { opacity: 0, y: reduce ? 0 : 10 }, show: { opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.28 } } }} {...props}>{children}</motion.div>
}

export function AnimatedNumber({ value, className = '' }) {
  const reduce = useReducedMotion()
  return <motion.span className={className} key={String(value)} initial={reduce ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.25 }}>{value}</motion.span>
}
