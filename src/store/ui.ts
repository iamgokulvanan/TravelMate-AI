import { create } from 'zustand'
import type { User } from '../types'
interface S { menu: boolean; toggleMenu: () => void; user: User | null; setUser: (u: User | null) => void; toast: string; notify: (m: string) => void }
export const useUI = create<S>(set => ({ menu: false, toggleMenu: () => set(s => ({ menu: !s.menu })), user: null, setUser: user => set({ user }),
  toast: '', notify: m => { set({ toast: m }); setTimeout(() => set({ toast: '' }), 2500) } }))
