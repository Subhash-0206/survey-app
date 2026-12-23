import { useState } from 'react';
import { Link as RouterLink, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AppBar, Avatar, Box, Button, Container, IconButton, Menu, MenuItem, Toolbar, Typography, Divider, ListItemIcon } from '@mui/material';
import PollIcon from '@mui/icons-material/Poll';
import PersonIcon from '@mui/icons-material/Person';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAuth } from '../../context/AuthContext';

const navSx = {
  color: 'inherit',
  '&.active': { bgcolor: 'rgba(255,255,255,0.18)' },
};

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <a href="#main" className="skip-link">Skip to content</a>
      <AppBar position="sticky" elevation={1}>
        <Toolbar sx={{ gap: 1 }}>
          <PollIcon sx={{ mr: 0.5 }} />
          <Typography variant="h6" component={RouterLink} to="/" sx={{ color: 'inherit', textDecoration: 'none', fontWeight: 700, mr: 2 }}>
            Survey Application-Modified
          </Typography>
          <Button component={NavLink} to="/" end sx={navSx}>My surveys</Button>
          <Button component={NavLink} to="/templates" sx={navSx}>Templates</Button>
          {isAdmin && <Button component={NavLink} to="/admin" sx={navSx}>Admin</Button>}
          <Box sx={{ flexGrow: 1 }} />
          <IconButton color="inherit" onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account menu" aria-haspopup="true">
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main', fontSize: 14 }}>
              {user?.name?.[0]?.toUpperCase()}
            </Avatar>
          </IconButton>
          <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
            <Box sx={{ px: 2, py: 1 }}>
              <Typography variant="subtitle2">{user?.name}</Typography>
              <Typography variant="caption" color="text.secondary">{user?.email}</Typography>
            </Box>
            <Divider />
            <MenuItem onClick={() => { setAnchor(null); navigate('/profile'); }}>
              <ListItemIcon><PersonIcon fontSize="small" /></ListItemIcon>Profile
            </MenuItem>
            <MenuItem onClick={async () => { setAnchor(null); await logout(); navigate('/login'); }}>
              <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>Sign out
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>
      <Container id="main" component="main" maxWidth="lg" sx={{ py: 4 }}>
        <Outlet />
      </Container>
    </Box>
  );
}
