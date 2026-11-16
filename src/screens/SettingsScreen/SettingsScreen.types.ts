import type { Computer } from '@/data';

export interface ComputerRowProps {
  computer: Computer;
  onDisconnect: (computer: Computer) => void;
}
