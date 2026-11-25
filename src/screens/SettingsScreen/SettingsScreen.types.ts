import type { Computer } from '@/data';

export interface ComputerRowProps {
  computer: Computer;
  isDisconnecting: boolean;
  onDisconnect: (computer: Computer) => void;
}
