import * as DocumentPicker from "expo-document-picker";
import React, { useEffect, useState } from "react";
import { Platform, ScrollView, View, useWindowDimensions } from "react-native";
import {
  Avatar,
  Button,
  Dialog,
  IconButton,
  List,
  Portal,
  ProgressBar,
  Searchbar,
  Surface,
  Switch,
  Text,
  TextInput,
} from "react-native-paper";
import { db } from "../../../data_base/supabaseClient";
import { CustomAlert as Alert } from "../../ui/CustomAlert";
import { generateCertificateHTML } from "../CertificateTemplate";

export default function CertificateGeneratorDialog(props: any) {
  const {
    visible,
    onDismiss,
    domain,
    title,
    theme,
    t,
    dialogStyle,
    user,
    setActiveResource,
    setPdfViewMode,
  } = props;

  const { width, height } = useWindowDimensions();
  const isMobile = width < 600;

  const [localVisibleOverride, setLocalVisibleOverride] = useState(false);
  const [isPreviewActive, setIsPreviewActive] = useState(false);
  const isActuallyVisible = visible || localVisibleOverride;

  const [viewMode, setViewMode] = useState<"list" | "edit">("list");
  const [searchQuery, setSearchQuery] = useState("");

  // Track the R2 Storage Key for cleanup if they cancel
  const [tempStoragePath, setTempStoragePath] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [totalScore, setTotalScore] = useState<number>(0);
  const [existingCertUrl, setExistingCertUrl] = useState<string | null>(null);

  // Added for manual name and tutor name
  const [manualName, setManualName] = useState("");
  const [tutorName, setTutorName] = useState("");
  const [useManualName, setUseManualName] = useState(false);

  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [signatureUri, setSignatureUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (visible && !localVisibleOverride && !isPreviewActive) {
      loadUserList();
      setViewMode("list");
      setSelectedStudent(null);
      setExistingCertUrl(null);
      setIsPreviewActive(false);
    }
  }, [visible]);

  const handleClose = async () => {
    setLocalVisibleOverride(false);
    setIsPreviewActive(false);

    // CLEANUP: If we uploaded a preview to R2 but they cancelled, delete it
    if (tempStoragePath) {
      await db.deleteFile(tempStoragePath);
      setTempStoragePath(null);
    }

    onDismiss();
    if (isPreviewActive) setActiveResource(null);
  };

  const loadUserList = async () => {
    setIsGenerating(true);
    const users = await db.getDomainUsersWithCerts(domain);
    setAllUsers(users);
    setIsGenerating(false);
  };

  const handleSelectStudent = async (student: any) => {
    setSelectedStudent(student);
    setIsGenerating(true);
    try {
      const previousCert = await db.getMyCertificate(
        student.user_id,
        "Full Curriculum",
        domain,
      );
      if (previousCert) setExistingCertUrl(previousCert);

      const allExercises = await db.getAllExercisesForDomain(domain);
      const exerciseIds = allExercises.map((ex: any) => ex.id);
      const allSubs = await db.getBatchSubmissions(
        exerciseIds,
        student.user_id,
      );

      const total = allSubs.reduce(
        (sum: number, sub: any) => sum + Number(sub.grade || 0),
        0,
      );

      setTotalScore(total);
      setViewMode("edit");
    } catch (e) {
      //console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  const getBase64FromUrl = async (
    url: string | null,
  ): Promise<string | null> => {
    if (!url) return null;
    if (url.startsWith("data:")) return url;
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      //console.error("Failed to convert image to base64", error);
      return null;
    }
  };

  const getHtml = async (): Promise<string> => {
    const logoBase64 = await getBase64FromUrl(logoUri);
    const signatureBase64 = await getBase64FromUrl(signatureUri);
    const today = new Date().toLocaleDateString();

    // Logic: Use manual name input if the toggle is on, otherwise use DB name
    const finalName = useManualName ? manualName : selectedStudent.full_name;

    return generateCertificateHTML(
      finalName,
      title || "Full Curriculum",
      totalScore, // Automated score from DB logic remains unchanged
      today,
      logoBase64,
      signatureBase64,
      tutorName, // Passing the written tutor name here
      t,
    );
  };

  const handlePreview = async () => {
    setIsGenerating(true);
    try {
      const html = await getHtml();
      const localUri = await db.generatePdfOnServer(html);
      if (!localUri) throw new Error("PDF generation failed");

      // 1. Upload to R2 exactly like handleSaveSolution
      const fileName = `Preview_${selectedStudent.full_name.replace(/\s/g, "_")}.pdf`;
      const r2StorageKey = await db.uploadCourseFile(
        localUri,
        "Certificates",
        domain,
        fileName,
      );

      if (!r2StorageKey) throw new Error("Upload failed");

      // 2. Track it for cleanup
      setTempStoragePath(r2StorageKey);

      // 3. Pass the RAW R2 Key to setActiveResource (Do NOT use getSecureImageUrl here!)
      // CourseScreenTemplate's useEffect will automatically catch this and sign it perfectly.
      setActiveResource({
        id: "preview_" + Date.now(),
        title: `Preview: ${selectedStudent.full_name}`,
        type: "pdf",
        path: r2StorageKey,
      });

      setPdfViewMode("pdf");
      setIsPreviewActive(true);
      setLocalVisibleOverride(false);
      onDismiss();
    } catch (e) {
      //console.error("Preview Error:", e);
      Alert.alert(t("error"), t("fail_preview"));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleViewExisting = (fileUrl: string) => {
    setActiveResource({
      id: "existing",
      title: `Existing: ${selectedStudent.full_name}`,
      type: "pdf",
      path: fileUrl,
    });
    setPdfViewMode("pdf");
    setIsPreviewActive(true);
    setLocalVisibleOverride(false);
    onDismiss();
  };

  const handleSend = async () => {
    setIsGenerating(true);
    try {
      let r2StorageKey = tempStoragePath;

      // If they skipped preview, upload directly to R2
      if (!r2StorageKey) {
        const html = await getHtml();
        const localUri = await db.generatePdfOnServer(html);
        const fileName = `${selectedStudent.full_name.replace(/\s/g, "_")}_Cert.pdf`;
        r2StorageKey = await db.uploadCourseFile(
          localUri!,
          "Certificates",
          domain,
          fileName,
        );
      }

      if (!r2StorageKey) throw new Error("Upload failed");

      // SAVE TO DB: Store the raw R2 Storage Key into the certificates table
      await db.saveCertificate(
        selectedStudent.user_id,
        "Full Curriculum",
        domain,
        r2StorageKey,
      );

      // IMPORTANT: Clear temp state so handleClose doesn't delete the final certificate
      setTempStoragePath(null);

      // SEND BROADCAST
      await db
        .sendBroadcast(
          domain,
          user.user_id,
          "certificate",
          `🎓 ${t("certificate_ready") || "Certificate Ready!"}`,
          "Curriculum",
          `${t("score_") || "Score"}: ${totalScore}`,
          [selectedStudent.user_id],
        )
        .catch();

      Alert.alert(
        t("success"),
        t("certificate_issued") || "Certificate issued!",
      );
      handleClose();
    } catch (e) {
      //console.error("Send Error:", e);
      Alert.alert(t("error"), t("upload_failed") || "Upload failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const filteredUsers = allUsers.filter((u) =>
    u.full_name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <>
      {!isActuallyVisible && isPreviewActive && (
        <Portal>
          <View
            style={{
              position: "absolute",
              bottom: Platform.OS === "web" ? 40 : 80,
              width: "100%",
              alignItems: "center",
              zIndex: 10000,
              pointerEvents: "box-none",
            }}
          >
            <Button
              mode="contained"
              icon="file-document-edit"
              onPress={() => setLocalVisibleOverride(true)}
              buttonColor={theme.colors.primary}
              textColor="white"
              style={{
                borderRadius: 30,
                elevation: 8,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 4,
              }}
              contentStyle={{ height: 50, paddingHorizontal: 20 }}
              labelStyle={{ fontSize: isMobile ? 14 : 16, fontWeight: "bold" }}
            >
              {t("resume_certificate_setup") || "Back to Settings"}
            </Button>
          </View>
        </Portal>
      )}

      <Portal>
        <Dialog
          visible={isActuallyVisible}
          onDismiss={handleClose}
          style={[{ maxHeight: height * 0.85 }, dialogStyle]}
        >
          <Dialog.Title>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {viewMode === "edit" && (
                <IconButton
                  icon="arrow-left"
                  onPress={() => setViewMode("list")}
                />
              )}
              <Text
                variant="headlineSmall"
                style={{ flexShrink: 1 }}
                numberOfLines={2}
              >
                {viewMode === "list"
                  ? t("student_directory")
                  : t("configure_certificate")}
              </Text>
            </View>
          </Dialog.Title>

          <Dialog.Content style={{ paddingHorizontal: 0, flexShrink: 1 }}>
            {viewMode === "list" ? (
              <View style={{ paddingHorizontal: 20, flexShrink: 1 }}>
                <Searchbar
                  placeholder={t("search_students")}
                  onChangeText={setSearchQuery}
                  value={searchQuery}
                  style={{
                    marginBottom: 15,
                    elevation: 0,
                    backgroundColor: "#f5f5f5",
                  }}
                />
                <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
                  {filteredUsers.map((u) => (
                    <List.Item
                      key={u.user_id}
                      title={u.full_name}
                      description={u.hasCert ? t("cert_issued") : t("no_cert")}
                      onPress={() => handleSelectStudent(u)}
                      left={(p) => (
                        <Avatar.Text
                          {...p}
                          size={40}
                          label={u.full_name.substring(0, 2).toUpperCase()}
                          style={{
                            backgroundColor: u.hasCert ? "#d4af37" : "#ccc",
                          }}
                        />
                      )}
                      right={(p) => (
                        <List.Icon
                          {...p}
                          icon={
                            u.hasCert ? "certificate" : "certificate-outline"
                          }
                          color={u.hasCert ? "#d4af37" : "gray"}
                        />
                      )}
                    />
                  ))}
                </ScrollView>
              </View>
            ) : (
              <View style={{ flexShrink: 1 }}>
                <ScrollView
                  contentContainerStyle={{ padding: isMobile ? 15 : 25 }}
                >
                  <Surface
                    style={{
                      padding: 15,
                      borderRadius: 10,
                      backgroundColor: theme.colors.elevation.level2,
                      marginBottom: 20,
                    }}
                    elevation={1}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        variant="titleMedium"
                        style={{ fontWeight: "bold", flex: 1 }}
                      >
                        {selectedStudent.full_name}
                      </Text>
                      {/* Toggle to allow manual name override */}
                      <View
                        style={{ flexDirection: "row", alignItems: "center" }}
                      >
                        <Text variant="bodySmall" style={{ marginRight: 5 }}>
                          {t("custom_name") || "Edit Name"}
                        </Text>
                        <Switch
                          value={useManualName}
                          onValueChange={(val) => {
                            setUseManualName(val);
                            if (val) setManualName(selectedStudent.full_name);
                          }}
                        />
                      </View>
                    </View>

                    {useManualName && (
                      <TextInput
                        label={t("student_name")}
                        value={manualName}
                        onChangeText={setManualName}
                        mode="outlined"
                        dense
                        style={{ marginTop: 10, backgroundColor: "white" }}
                      />
                    )}

                    <View
                      style={{
                        marginTop: 10,
                        borderTopWidth: 1,
                        borderTopColor: "#ccc",
                        paddingTop: 10,
                      }}
                    >
                      <Text
                        variant="bodyMedium"
                        style={{
                          fontWeight: "bold",
                          color: theme.colors.primary,
                        }}
                      >
                        {t("calculated_score")}: {totalScore} {t("points")}
                      </Text>
                    </View>

                    <TextInput
                      label={t("tutor_name") || "Tutor Name"}
                      value={tutorName}
                      onChangeText={setTutorName}
                      mode="outlined"
                      placeholder={t("signature_name")}
                      style={{ marginTop: 15, backgroundColor: "white" }}
                    />

                    {existingCertUrl && (
                      <Button
                        mode="text"
                        icon="eye"
                        onPress={() => handleViewExisting(existingCertUrl)}
                        style={{ marginTop: 5 }}
                      >
                        {t("view_existing_cert")}
                      </Button>
                    )}
                  </Surface>

                  <Text style={{ fontWeight: "bold", marginBottom: 10 }}>
                    {t("custom_assets")}
                  </Text>
                  <View
                    style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}
                  >
                    <Button
                      mode="outlined"
                      icon={logoUri ? "check" : "upload"}
                      style={{ flex: 1 }}
                      onPress={async () => {
                        const r = await DocumentPicker.getDocumentAsync({
                          type: "image/*",
                        });
                        if (!r.canceled) setLogoUri(r.assets[0].uri);
                      }}
                    >
                      {t("logo")}
                    </Button>

                    <Button
                      mode="outlined"
                      icon={signatureUri ? "check" : "upload"}
                      style={{ flex: 1 }}
                      onPress={async () => {
                        const r = await DocumentPicker.getDocumentAsync({
                          type: "image/*",
                        });
                        if (!r.canceled) setSignatureUri(r.assets[0].uri);
                      }}
                    >
                      {t("signature_im")}
                    </Button>
                  </View>
                </ScrollView>
              </View>
            )}
          </Dialog.Content>

          {isGenerating && viewMode === "edit" && (
            <View
              style={{
                paddingHorizontal: 20,
                paddingBottom: 10,
                backgroundColor: "transparent",
              }}
            >
              <ProgressBar
                indeterminate
                color={theme.colors.primary}
                style={{ height: 4, borderRadius: 2 }}
              />
              <Text
                style={{
                  color: "gray",
                  fontSize: 12,
                  marginTop: 5,
                  textAlign: "center",
                }}
              >
                {t("generating_pdf")}
              </Text>
            </View>
          )}

          <Dialog.Actions
            style={{
              flexDirection: "row",
              justifyContent: isMobile ? "space-between" : "flex-end",
              paddingHorizontal: isMobile ? 10 : 15,
              paddingBottom: 15,
            }}
          >
            <Button
              onPress={handleClose}
              disabled={isGenerating}
              style={{ flex: isMobile ? 1 : undefined, marginHorizontal: 2 }}
              labelStyle={{ fontSize: isMobile ? 11 : 14 }}
              contentStyle={isMobile ? { paddingHorizontal: 0 } : {}}
            >
              {t("cancel")}
            </Button>

            {viewMode === "edit" && (
              <Button
                mode="outlined"
                onPress={handlePreview}
                disabled={isGenerating}
                icon="eye"
                style={{ flex: isMobile ? 1 : undefined, marginHorizontal: 2 }}
                labelStyle={{ fontSize: isMobile ? 11 : 14 }}
                contentStyle={isMobile ? { paddingHorizontal: 0 } : {}}
              >
                {t("media_view_title")}
              </Button>
            )}

            {viewMode === "edit" && (
              <Button
                mode="contained"
                onPress={handleSend}
                disabled={isGenerating}
                icon="send"
                style={{
                  flex: isMobile ? 1.2 : undefined,
                  marginHorizontal: 2,
                }}
                labelStyle={{ fontSize: isMobile ? 11 : 14 }}
                contentStyle={isMobile ? { paddingHorizontal: 0 } : {}}
              >
                {existingCertUrl ? t("update") : t("send")}
              </Button>
            )}
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}
