import EditorHome from '../../../../views/EditorHome.jsx';
import PanelLayout from '../../../../layouts/PanelLayout.jsx';
import PageAccess from '../../../../components/PageAccess.jsx';
export const metadata = { title: 'ویرایشگر صفحات | مدیریت نیمکت', robots: { index: false, follow: false } };
export default function Page() {
  return (
    <PageAccess role="admin">
      <PanelLayout variant="admin">
        <EditorHome />
      </PanelLayout>
    </PageAccess>
  );
}
