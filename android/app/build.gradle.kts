import java.nio.file.Files
import java.nio.file.StandardCopyOption
import kotlin.io.path.Path
import kotlin.io.path.createDirectories
import kotlin.io.path.exists
import kotlin.io.path.isDirectory
import kotlin.io.path.listDirectoryEntries
import kotlin.io.path.name
import kotlin.io.path.notExists
import kotlin.io.path.relativeTo

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.christianappempire.scrappydog"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.christianappempire.scrappydog"
        minSdk = 26
        targetSdk = 35
        versionCode = 4
        versionName = "2.0"
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
            buildConfigField("boolean", "USE_TEST_ADS", "true")
        }
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            buildConfigField("boolean", "USE_TEST_ADS", "false")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
        viewBinding = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.constraintlayout:constraintlayout:2.2.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("com.google.android.gms:play-services-ads:23.6.0")
    implementation("com.android.billingclient:billing-ktx:7.1.1")
}

tasks.register("syncScrappyAssets") {
    group = "scrappy"
    description = "Copy shared scrappy-redesign game into android assets"
    val sourceRoot = rootProject.projectDir.resolve("../scrappy-redesign").toPath()
    val destRoot = project.projectDir.resolve("src/main/assets/scrappy-redesign").toPath()
    inputs.dir(sourceRoot)
    outputs.dir(destRoot)
    doLast {
        if (sourceRoot.notExists() || !sourceRoot.isDirectory()) {
            throw GradleException("Missing shared game folder at $sourceRoot")
        }
        if (destRoot.exists()) {
            destRoot.toFile().deleteRecursively()
        }
        destRoot.createDirectories()
        fun copyTree(from: java.nio.file.Path) {
            from.listDirectoryEntries().forEach { entry ->
                val relative = entry.relativeTo(sourceRoot)
                val target = destRoot.resolve(relative.toString())
                if (Files.isDirectory(entry)) {
                    target.createDirectories()
                    copyTree(entry)
                } else if (entry.name != ".DS_Store") {
                    target.parent?.createDirectories()
                    Files.copy(entry, target, StandardCopyOption.REPLACE_EXISTING)
                }
            }
        }
        copyTree(sourceRoot)
    }
}

tasks.named("preBuild").configure {
    dependsOn("syncScrappyAssets")
}
