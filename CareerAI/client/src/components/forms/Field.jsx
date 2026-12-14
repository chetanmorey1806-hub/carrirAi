import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Autocomplete, FormControlLabel, IconButton, InputAdornment, MenuItem, Switch, TextField } from '@mui/material';
import { Eye, EyeOff } from 'lucide-react';

/** React Hook Form + MUI field. type: text | password | select | tags | switch | date | number ... */
export default function Field({ control, name, label, type = 'text', rules, options, required, helper, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <Controller control={control} name={name} rules={{ ...(required && { required: 'Required' }), ...rules }} render={({ field, fieldState: { error } }) => {
      const common = { label, required, error: Boolean(error), helperText: error?.message ?? helper, inputRef: field.ref };
      if (type === 'switch') return <FormControlLabel control={<Switch checked={Boolean(field.value)} onChange={(e) => field.onChange(e.target.checked)} />} label={label} />;
      if (type === 'tags') return <Autocomplete multiple freeSolo options={options ?? []} value={field.value ?? []} onChange={(_, v) => field.onChange([...new Set(v.map((s) => s.trim()).filter(Boolean))])} onBlur={(e) => { const t = e.target.value?.trim(); if (t) field.onChange([...new Set([...(field.value ?? []), t])]); field.onBlur(); }} renderInput={(p) => <TextField {...p} label={label} error={Boolean(error)} helperText={error?.message ?? helper ?? 'Type and press Enter to add'} />} {...rest} />;
      return (
        <TextField {...common} name={name} value={field.value ?? ''} onChange={field.onChange} onBlur={field.onBlur} select={type === 'select'} type={type === 'password' ? (show ? 'text' : 'password') : type === 'select' ? undefined : type}
          slotProps={{
            inputLabel: type === 'date' ? { shrink: true } : undefined,
            input: type === 'password' ? { endAdornment: <InputAdornment position="end"><IconButton aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)} edge="end">{show ? <EyeOff size={18} /> : <Eye size={18} />}</IconButton></InputAdornment> } : undefined,
          }} {...rest}>
          {type === 'select' ? [!required && <MenuItem key="" value=""><em>Not set</em></MenuItem>, ...options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)] : undefined}
        </TextField>
      );
    }} />
  );
}
export const passwordRules = { minLength: { value: 8, message: 'Use at least 8 characters' }, validate: (v) => (/[A-Za-z]/.test(v) && /\d/.test(v)) || 'Include a letter and a number' };
export const emailRules = { pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } };
