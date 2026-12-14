import { createContext, useCallback, useContext, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';

const Ctx = createContext(null);
/** const confirm = useConfirm(); if (await confirm({ title, text })) ... */
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const [open, setOpen] = useState(false);
  const confirm = useCallback((options) => new Promise((resolve) => { setState({ ...options, resolve }); setOpen(true); }), []);
  const close = (answer) => { state.resolve(answer); setOpen(false); };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Dialog open={open} onClose={() => close(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>{state?.title}</DialogTitle>
        <DialogContent><p className="muted">{state?.text}</p></DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => close(false)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={() => close(true)}>{state?.action ?? 'Delete'}</Button>
        </DialogActions>
      </Dialog>
    </Ctx.Provider>
  );
}
