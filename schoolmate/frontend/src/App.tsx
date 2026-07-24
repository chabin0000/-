import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { ReviewPage } from './pages/ReviewPage';
import { UploadPage } from './pages/UploadPage';

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <Navigate to="/upload" replace /> },
      { path: '/upload', element: <UploadPage /> },
      { path: '/review', element: <ReviewPage /> },
      { path: '*', element: <Navigate to="/upload" replace /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
