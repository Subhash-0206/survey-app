import { useState } from 'react';
import { Button, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { QUESTION_TYPES, TYPE_ORDER } from '../../utils/questionTypes';

export default function QuestionTypePicker({ onPick, disabled, loading }) {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <Button variant="contained" startIcon={<AddIcon />} disabled={disabled || loading}
        onClick={(e) => setAnchor(e.currentTarget)} aria-haspopup="menu" aria-expanded={!!anchor}>
        Add question
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {TYPE_ORDER.map((type) => {
          const { label, icon: Icon } = QUESTION_TYPES[type];
          return (
            <MenuItem key={type} onClick={() => { setAnchor(null); onPick(type); }}>
              <ListItemIcon><Icon fontSize="small" /></ListItemIcon>
              <ListItemText>{label}</ListItemText>
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}
