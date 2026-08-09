import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useId } from 'react';

const Switch1 = () => {
  const id = useId();
  return (
    <div className="flex items-center space-x-2">
      <Switch id={id} />
      <Label htmlFor={id}>Enable Notifications</Label>
    </div>
  );
};

export default Switch1;
